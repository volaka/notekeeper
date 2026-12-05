import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import { findRanges, type Range } from "./findMatches";

// Highlights text in the editor. Two uses:
//  - "find": the find bar (Cmd/Ctrl+F): one current match, next/prev, replace
//  - "highlight": the words of the sidebar search when a result is opened; cleared by editing or Esc
// Display only: the document is never touched except by replaceCurrent / replaceAll.
export type FindMode = "none" | "highlight" | "find";
export type FindState = { mode: FindMode; terms: string[]; caseSensitive: boolean; current: number; matches: Range[]; deco: DecorationSet };

export const findKey = new PluginKey<FindState>("findReplace");

// TipTap's trailing-paragraph plugin reacts to any transaction; showing or moving highlights must not make it
// change (and so re-save) the note.
const SKIP_TRAILING = "skipTrailingNode";

type Meta = { mode?: FindMode; terms?: string[]; caseSensitive?: boolean; current?: number; after?: number };

// Matches are searched in each text block on its own (so never across paragraphs).
// Non-text inline nodes (images, line breaks) count as one "\n", so text offsets equal document offsets.
export function computeMatches(doc: PMNode, terms: string[], caseSensitive: boolean): Range[] {
  const out: Range[] = [];
  if (terms.every((t) => !t)) return out;
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = "";
    node.forEach((child) => {
      text += child.isText ? child.text! : "\n".repeat(child.nodeSize);
    });
    for (const r of findRanges(text, terms, caseSensitive)) out.push({ from: pos + 1 + r.from, to: pos + 1 + r.to });
    return false;
  });
  return out;
}

function build(doc: PMNode, mode: FindMode, terms: string[], caseSensitive: boolean, current: number, matches: Range[]): FindState {
  const decos =
    mode === "none"
      ? []
      : matches.map((m, i) =>
          Decoration.inline(m.from, m.to, { class: mode === "highlight" ? "search-hit" : i === current ? "find-match find-current" : "find-match" })
        );
  return { mode, terms, caseSensitive, current, matches, deco: DecorationSet.create(doc, decos) };
}

const EMPTY = (doc: PMNode) => build(doc, "none", [], false, 0, []);

export const FindReplace = Extension.create({
  name: "findReplace",
  addProseMirrorPlugins() {
    return [
      new Plugin<FindState>({
        key: findKey,
        state: {
          init: (_c, state) => EMPTY(state.doc),
          apply(tr, prev, _old, state) {
            const meta = tr.getMeta(findKey) as Meta | undefined;
            if (meta) {
              const mode = meta.mode ?? prev.mode;
              if (mode === "none") return EMPTY(state.doc);
              const terms = meta.terms ?? prev.terms;
              const cs = meta.caseSensitive ?? prev.caseSensitive;
              const matches = computeMatches(state.doc, terms, cs);
              let current = meta.current ?? prev.current;
              if (meta.current === undefined && (meta.terms !== undefined || meta.caseSensitive !== undefined || meta.mode !== undefined)) {
                const at = meta.after ?? state.selection.from;
                current = Math.max(0, matches.findIndex((m) => m.from >= at)); // first match from the cursor on
              }
              if (meta.after !== undefined && meta.current === undefined) {
                const i = matches.findIndex((m) => m.from >= meta.after!);
                current = i < 0 ? 0 : i;
              }
              return build(state.doc, mode, terms, cs, Math.min(current, Math.max(0, matches.length - 1)), matches);
            }
            if (!tr.docChanged || prev.mode === "none") return prev;
            if (prev.mode === "highlight") {
              // appended by a plugin (e.g. the trailing paragraph): the user's own change, if any, was already seen
              if (tr.getMeta("preventUpdate") || tr.getMeta("appendedTransaction")) return { ...prev, deco: prev.deco.map(tr.mapping, tr.doc) }; // not an edit
              return EMPTY(state.doc); // the user edited: the highlights are done
            }
            const matches = computeMatches(state.doc, prev.terms, prev.caseSensitive);
            return build(state.doc, "find", prev.terms, prev.caseSensitive, Math.min(prev.current, Math.max(0, matches.length - 1)), matches);
          },
        },
        props: {
          decorations: (state) => findKey.getState(state)?.deco,
          handleKeyDown(view, event) {
            if (event.key === "Escape" && findKey.getState(view.state)?.mode === "highlight") {
              view.dispatch(view.state.tr.setMeta(findKey, { mode: "none" } satisfies Meta).setMeta(SKIP_TRAILING, true));
            }
            return false;
          },
        },
      }),
    ];
  },
});

export function getFindState(state: EditorState): FindState | undefined {
  return findKey.getState(state);
}

function send(editor: Editor, meta: Meta) {
  if (editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(findKey, meta).setMeta(SKIP_TRAILING, true));
}

export const setFind = (editor: Editor, terms: string[], caseSensitive: boolean) => send(editor, { mode: "find", terms, caseSensitive });
export const setHighlights = (editor: Editor, terms: string[]) => send(editor, { mode: "highlight", terms, caseSensitive: false, current: 0 });
export const clearFind = (editor: Editor) => send(editor, { mode: "none" });
export const setCurrent = (editor: Editor, current: number) => send(editor, { current });

// Replaces the current match; the next one becomes current.
export function replaceCurrent(editor: Editor, text: string): boolean {
  const st = getFindState(editor.state);
  const m = st?.matches[st.current];
  if (!st || st.mode !== "find" || !m || !editor.isEditable) return false;
  const tr = editor.state.tr.insertText(text, m.from, m.to).setMeta(findKey, { after: m.from + text.length } satisfies Meta);
  editor.view.dispatch(tr);
  return true;
}

export function replaceAll(editor: Editor, text: string): number {
  const st = getFindState(editor.state);
  if (!st || st.mode !== "find" || st.matches.length === 0 || !editor.isEditable) return 0;
  const tr = editor.state.tr;
  for (const m of [...st.matches].reverse()) tr.insertText(text, m.from, m.to); // from the end, so earlier positions stay valid
  editor.view.dispatch(tr);
  return st.matches.length;
}

// Scrolls the editor's scroll area so the current match is in view (without moving the cursor or taking focus).
export function scrollToCurrent(editor: Editor) {
  const st = getFindState(editor.state);
  const m = st?.matches[st.current];
  if (!m) return;
  try {
    const box = editor.view.coordsAtPos(m.from);
    const scroller = editor.view.dom.closest(".editor-content") as HTMLElement | null;
    if (!scroller) return;
    const r = scroller.getBoundingClientRect();
    if (box.top < r.top + 50 || box.bottom > r.bottom - 50) scroller.scrollTop += box.top - (r.top + r.height / 3);
  } catch {
    // not displayed (yet)
  }
}
