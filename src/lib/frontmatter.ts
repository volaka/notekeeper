import { parse, stringify } from "yaml";

export type Note = { frontmatter: Record<string, unknown>; body: string };

// "---", YAML, "---", and the one blank line serializeNote puts after it (so a save never grows the gap).
const FM = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n(?:\r?\n)?|$)/;

export function parseNote(text: string): Note {
  const m = FM.exec(text);
  if (m) {
    try {
      const data = parse(m[1]);
      if (data && typeof data === "object" && !Array.isArray(data)) {
        return { frontmatter: data as Record<string, unknown>, body: text.slice(m[0].length) };
      }
    } catch {
      // invalid YAML: keep the whole file as body so nothing is lost
    }
  }
  return { frontmatter: {}, body: text };
}

export function serializeNote(note: Note): string {
  const hasFm = Object.keys(note.frontmatter).length > 0;
  const head = hasFm ? `---\n${stringify(note.frontmatter)}---\n\n` : "";
  return head + note.body;
}
