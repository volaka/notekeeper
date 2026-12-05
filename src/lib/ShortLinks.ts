import { Extension } from "@tiptap/core";
import type { Mark } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { fetchPageTitle } from "./pageTitle";
import { isWebHref, linkLabel, webLabel } from "./links";

type Found = { from: number; to: number; href: string; text: string; marks: readonly Mark[] };

function decode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

// Text nodes that are links, with the cursor not on them (we never rewrite what is being typed).
function linkNodes(state: EditorState): Found[] {
  const { from: selFrom, to: selTo } = state.selection;
  const out: Found[] = [];
  state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const href = node.marks.find((m) => m.type.name === "link")?.attrs.href as string | undefined;
    if (!href) return;
    const to = pos + node.nodeSize;
    if (selFrom <= to && selTo >= pos) return;
    out.push({ from: pos, to, href, text: node.text, marks: node.marks });
  });
  return out;
}

// true while the last change to the document was typed/pasted by the user (not loading a note, not a title swap).
// Opening a note must never go online or change the file, so nothing is looked up before the first real edit.
const userEditing = new PluginKey<boolean>("shortLinksUserEditing");
const isUserEdit = (tr: Transaction) =>
  !tr.getMeta("preventUpdate") && !tr.getMeta("appendedTransaction")?.getMeta("preventUpdate") && tr.getMeta("addToHistory") !== false;

const isRaw = (f: Found) => f.text === f.href || f.text === decode(f.href);

// Page titles found so far (null = none / failed: not asked again until the app restarts)
const titles = new Map<string, string | null>();
const pending = new Set<string>();

// Editor sets this so a real failure (offline, blocked, plugin missing) is shown once instead of staying silent.
// Settings → "Web link titles": when false no page titles are looked up.
export const linkTitleSettings = { enabled: true };

export const linkTitleProblems: { handler: ((message: string) => void) | null; reported: boolean } = { handler: null, reported: false };

// A link whose text is its own address becomes a short label ("auth0.com/…/react-native") and,
// when the page can be reached, the title of the web page. Links with text you wrote are never touched.
export const ShortLinks = Extension.create({
  name: "shortLinks",
  addProseMirrorPlugins() {
    const applyTitles = (view: EditorView) => {
      const tr = view.state.tr;
      const todo = linkNodes(view.state).filter((f) => {
        const title = titles.get(f.href);
        return linkTitleSettings.enabled && isWebHref(f.href) && !!title && title !== f.text && (isRaw(f) || f.text === webLabel(f.href));
      });
      if (todo.length === 0) return;
      for (const f of todo.reverse()) tr.replaceWith(f.from, f.to, view.state.schema.text(titles.get(f.href)!, f.marks));
      // preventUpdate: the title is only shown; it is saved together with your next edit, never on its own
      view.dispatch(tr.setMeta("addToHistory", false).setMeta("preventUpdate", true));
    };

    return [
      new Plugin({
        key: userEditing,
        state: { init: () => false, apply: (tr, prev) => (tr.docChanged ? isUserEdit(tr) : prev) },
        // 1. immediately: raw address -> short label
        appendTransaction(_trs, _old, state) {
          const todo = linkNodes(state).filter((f) => {
            const label = linkLabel(f.href);
            return !!label && label !== f.text && isRaw(f);
          });
          if (todo.length === 0) return null;
          const tr = state.tr;
          for (const f of todo.reverse()) tr.replaceWith(f.from, f.to, state.schema.text(linkLabel(f.href)!, f.marks));
          return tr;
        },
        // 2. later: ask the page for its title, then use it
        view(view) {
          let alive = true;
          // only links that appeared since the previous state: a link that was already in the note is left alone
          const scan = (prev?: EditorState) => {
            let ready = false;
            if (!linkTitleSettings.enabled || !prev || !userEditing.getState(view.state)) return;
            const known = new Set(linkNodes(prev).map((f) => `${f.href}\n${f.text}`));
            for (const f of linkNodes(view.state)) {
              if (known.has(`${f.href}\n${f.text}`)) continue;
              if (!isWebHref(f.href) || !(isRaw(f) || f.text === webLabel(f.href))) continue;
              if (titles.has(f.href)) ready ||= !!titles.get(f.href);
              else if (!pending.has(f.href)) {
                pending.add(f.href);
                void fetchPageTitle(f.href)
                  .then((t) => {
                    pending.delete(f.href);
                    titles.set(f.href, t);
                    if (alive && t) applyTitles(view);
                  })
                  .catch((e) => {
                    pending.delete(f.href);
                    titles.set(f.href, null);
                    console.warn("page title:", f.href, e);
                    if (!linkTitleProblems.reported) {
                      linkTitleProblems.reported = true;
                      linkTitleProblems.handler?.(`Could not read the page title of ${webLabel(f.href)}: ${e instanceof Error ? e.message : e}`);
                    }
                  });
              }
            }
            if (ready) setTimeout(() => alive && applyTitles(view), 0);
          };
          return { update: (v: EditorView, prev: EditorState) => scan(prev), destroy: () => (alive = false) };
        },
      }),
    ];
  },
});
