import type { NoteNode } from "./labels";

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
export const isNoteHref = (href: string) => !/^[a-z][a-z0-9+.-]*:/i.test(href) && /\.md$/i.test(href);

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
