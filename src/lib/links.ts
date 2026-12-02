import type { NoteNode } from "./labels";
import { isAttachmentHref } from "./attachmentNames";

const split = (p: string) => p.split(/[\\/]/).filter(Boolean);

// Markdown link from one note to another: relative path, URL-encoded ("../Work/My%20note.md").
export function relativeLink(fromDir: string, toPath: string): string {
  const from = split(fromDir);
  const to = split(toPath);
  let i = 0;
  while (i < from.length && i < to.length - 1 && from[i] === to[i]) i++;
  const parts = [...from.slice(i).map(() => ".."), ...to.slice(i)];
  return parts.map(encodeURIComponent).join("/");
}

export type NoteLink = { name: string; href: string };

export function noteLinks(notes: NoteNode[], fromDir: string): NoteLink[] {
  return notes.map((n) => ({ name: n.name, href: relativeLink(fromDir, n.path) }));
}

// A relative link that points to a markdown file (an internal note link), as opposed to a web address.
export const isNoteHref = (href: string) => !/^[a-z][a-z0-9+.-]*:/i.test(href) && /\.md$/i.test(href) && !isAttachmentHref(href);

// Absolute path of a relative note link, or null when it escapes the notes folder.
export function resolveNoteHref(fromDir: string, href: string, root: string): string | null {
  const stack = split(fromDir);
  for (const part of href.split("/")) {
    let seg = part;
    try {
      seg = decodeURIComponent(part);
    } catch {
      /* keep as is */
    }
    if (seg === "." || seg === "") continue;
    if (seg === "..") stack.pop();
    else stack.push(seg);
  }
  const abs = (fromDir.startsWith("/") ? "/" : "") + stack.join("/");
  return abs === root || abs.startsWith(root + "/") ? abs : null;
}

type PMJson = { type?: string; text?: string; marks?: { type: string; attrs?: { href?: string } }[]; content?: PMJson[] };

export function noteNameOfHref(href: string): string {
  const last = href.split("/").pop() ?? href;
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    /* keep as is */
  }
  return name.replace(/\.md$/i, "");
}

export const isWebHref = (href: string) => /^https?:\/\//i.test(href);

// Short text for a web address: "auth0.com/docs/…/react-native" (host, first path part, last path part).
export function webLabel(href: string): string {
  try {
    const u = new URL(href);
    const host = u.hostname.replace(/^www\./, "");
    const segs = u.pathname.split("/").filter(Boolean).map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
    const label = segs.length === 0 ? host : segs.length <= 2 ? `${host}/${segs.join("/")}` : `${host}/…/${segs[segs.length - 1]}`;
    return label.length > 48 ? label.slice(0, 47) + "…" : label;
  } catch {
    return href;
  }
}

// What a link shows instead of its raw address: the note name, or the short web label. null = leave as is.
export function linkLabel(href: string): string | null {
  return isNoteHref(href) ? noteNameOfHref(href) : isWebHref(href) ? webLabel(href) : null;
}

// Links whose text is just the address (pasted, typed by hand, older versions) show the label instead.
// Returns null when nothing needed changing.
export function relabelLinks(doc: PMJson): PMJson | null {
  let changed = false;
  const fix = (node: PMJson): PMJson => {
    const href = node.type === "text" ? node.marks?.find((m) => m.type === "link")?.attrs?.href : undefined;
    if (href && linkLabel(href) && node.text) {
      let decoded = href;
      try {
        decoded = decodeURIComponent(href);
      } catch {
        /* keep as is */
      }
      if (node.text === href || node.text === decoded) {
        changed = true;
        return { ...node, text: linkLabel(href)! };
      }
    }
    return node.content ? { ...node, content: node.content.map(fix) } : node;
  };
  const fixed = fix(doc);
  return changed ? fixed : null;
}

const LINK = /(!?)\[([^\]]*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g;

const baseName = (path: string) => (path.split("/").pop() ?? path).replace(/\.md$/i, "");
const dirName = (path: string) => path.replace(/\/[^/]*$/, "");

// After notes were moved/renamed: makes every link to a note point at the note's new place.
// `oldDir` is where this text's note used to live, `newDir` where it lives now; `moves` maps old -> new note paths
// (absolute, "/" separated). A link whose text is the old note name gets the new name.
export function rewriteNoteLinks(text: string, oldDir: string, newDir: string, root: string, moves: Map<string, string>): string {
  let inFence = false;
  return text
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;
      return line.replace(LINK, (whole, bang: string, label: string, href: string, title: string) => {
        if (bang || !isNoteHref(href)) return whole;
        const target = resolveNoteHref(oldDir, href, root);
        if (!target) return whole;
        const moved = moves.get(target);
        const newTarget = moved ?? target;
        const newHref = relativeLink(newDir, newTarget);
        const newLabel = moved && label === baseName(target) ? baseName(moved) : label;
        return newHref === href && newLabel === label ? whole : `[${newLabel}](${newHref}${title})`;
      });
    })
    .join("\n");
}

export { dirName };

// Absolute paths of the notes that `text` (a note living in noteDir) links to.
export function noteLinkTargets(text: string, noteDir: string, root: string): string[] {
  const out = new Set<string>();
  let inFence = false;
  for (const line of text.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    for (const m of line.matchAll(LINK)) {
      if (m[1] || !isNoteHref(m[3])) continue;
      const target = resolveNoteHref(noteDir, m[3], root);
      if (target) out.add(target);
    }
  }
  return [...out];
}
