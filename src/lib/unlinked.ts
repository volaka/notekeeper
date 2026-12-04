import { dirName, noteLinkTargets, relativeLink } from "./links";

// An occurrence of a note's title in another note's text that is not a link yet. Offsets are into the body.
export type Mention = { start: number; end: number; text: string; before: string; after: string };

export const MIN_TITLE_LENGTH = 3;

const blank = (s: string) => s.replace(/[^\n]/g, " ");

// The text with everything that must not be linked blanked out (same length, so offsets stay valid):
// fenced and inline code, existing markdown links and images, <autolinks>, bare web addresses.
export function maskNonProse(text: string): string {
  let inFence = false;
  const lines = text.split("\n").map((line) => {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      return blank(line);
    }
    return inFence ? blank(line) : line;
  });
  return lines
    .join("\n")
    .replace(/(`+)[^\n]*?\1/g, blank)
    .replace(/!?\[[^\]\n]*\]\([^)\n]*\)/g, blank)
    .replace(/<[a-z][a-z0-9+.-]*:[^>\s]*>/gi, blank)
    .replace(/\bhttps?:\/\/[^\s)>\]]+/gi, blank);
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

function titleRegex(title: string): RegExp {
  const pattern = title.trim().split(/\s+/).map(escapeRegex).join("[ \\t]+");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`, "giu");
}

function snippetParts(body: string, start: number, end: number) {
  const tidy = (s: string) => s.replace(/\s+/g, " ");
  const from = Math.max(0, start - 40);
  const to = Math.min(body.length, end + 60);
  return {
    before: (from > 0 ? "…" : "") + tidy(body.slice(from, start)).replace(/^\s+/, ""),
    after: tidy(body.slice(end, to)).replace(/\s+$/, "") + (to < body.length ? "…" : ""),
  };
}

// Whole-word, case-insensitive occurrences of `title` in `body` that are plain prose.
// Titles shorter than MIN_TITLE_LENGTH never match.
export function findUnlinkedMentions(body: string, title: string): Mention[] {
  const t = title.trim();
  if (t.length < MIN_TITLE_LENGTH) return [];
  const masked = maskNonProse(body);
  const out: Mention[] = [];
  for (const m of masked.matchAll(titleRegex(t))) {
    const start = m.index!;
    const end = start + m[0].length;
    out.push({ start, end, text: body.slice(start, end), ...snippetParts(body, start, end) });
  }
  return out;
}

// Does `body` (a note in noteDir) already link to the note at `target`?
export const linksTo = (body: string, noteDir: string, root: string, target: string) => noteLinkTargets(body, noteDir, root).includes(target);

// The markdown the "@" picker produces: [Note name](relative/path.md); the text keeps what was written.
export function noteLinkMarkdown(text: string, fromDir: string, targetPath: string): string {
  const label = text.replace(/([[\]\\])/g, "\\$1");
  return `[${label}](${relativeLink(fromDir, targetPath)})`;
}

// Turns the given occurrences into links (the rest of the text is untouched). Each occurrence is checked against
// the text first; returns null when one no longer matches (the note changed since it was found).
export function linkMentions(body: string, mentions: Mention[], fromDir: string, targetPath: string): string | null {
  let out = body;
  for (const m of [...mentions].sort((a, b) => b.start - a.start)) {
    if (body.slice(m.start, m.end) !== m.text) return null;
    out = out.slice(0, m.start) + noteLinkMarkdown(m.text, fromDir, targetPath) + out.slice(m.end);
  }
  return out;
}

export { dirName };
