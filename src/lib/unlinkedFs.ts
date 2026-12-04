import { readTextFile } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";
import { parseNote } from "./frontmatter";
import type { NoteNode } from "./labels";
import { mtimeOf } from "./notes";
import { dirName, findUnlinkedMentions, linkMentions, linksTo, MIN_TITLE_LENGTH, type Mention } from "./unlinked";

export type UnlinkedNote = { note: NoteNode; mentions: Mention[] };

// Body of each note, remembered until the file's modified time changes.
const bodies = new Map<string, { mtime: number; body: string }>();

async function bodyOf(path: string): Promise<string> {
  const mtime = (await mtimeOf(path)) ?? 0;
  const cached = bodies.get(path);
  if (cached && mtime !== 0 && cached.mtime === mtime) return cached.body;
  const body = parseNote(await readTextFile(path)).body;
  bodies.set(path, { mtime, body });
  return body;
}

// Notes that mention `title` in plain text but don't link to the note at `target`.
export async function findUnlinkedNotes(root: string, notes: NoteNode[], target: string, title: string): Promise<UnlinkedNote[]> {
  if (title.trim().length < MIN_TITLE_LENGTH) return [];
  const found: UnlinkedNote[] = [];
  for (const n of notes) {
    if (n.path === target) continue;
    try {
      const body = await bodyOf(n.path);
      if (linksTo(body, dirName(n.path), root, target)) continue;
      const mentions = findUnlinkedMentions(body, title);
      if (mentions.length > 0) found.push({ note: n, mentions });
    } catch {
      // unreadable or just deleted
    }
  }
  return found.sort((a, b) => a.note.name.localeCompare(b.note.name));
}

// Links the occurrences of `title` in the note at `path`: one (by position) or all. The file is read again
// first so that nothing written since the search is lost; the frontmatter is kept byte for byte.
// Returns false when the note changed in the meantime (nothing is written then).
// (Only the selected note has an editor, and it is never the note being edited here, so no open editor can overwrite this.)
export async function linkInNote(path: string, target: string, title: string, which: Mention | "all"): Promise<boolean> {
  const raw = await readTextFile(path);
  const body = parseNote(raw).body;
  const head = raw.slice(0, raw.length - body.length);
  const fresh = findUnlinkedMentions(body, title);
  const chosen = which === "all" ? fresh : fresh.filter((m) => m.start === which.start && m.text === which.text);
  if (chosen.length === 0) return false;
  const next = linkMentions(body, chosen, dirName(path), target);
  if (next === null) return false;
  await writeTextAtomic(path, head + next);
  bodies.delete(path);
  return true;
}
