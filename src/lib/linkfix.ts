import { readTextFile } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";
import { dirName, rewriteNoteLinks } from "./links";

// `notePaths`: every note as it is NOW (after the move). `moves`: old -> new path of each moved note.
// Rewrites links in all notes (also inside the moved ones, whose relative links changed meaning).
// Returns the paths of the notes that were changed.
export async function fixLinksAfterMove(root: string, notePaths: string[], moves: Map<string, string>): Promise<string[]> {
  if (moves.size === 0) return [];
  const before = new Map([...moves].map(([from, to]) => [to, from]));
  const changed: string[] = [];
  for (const path of notePaths) {
    try {
      const text = await readTextFile(path);
      if (!text.includes(".md")) continue;
      const out = rewriteNoteLinks(text, dirName(before.get(path) ?? path), dirName(path), root, moves);
      if (out !== text) {
        await writeTextAtomic(path, out);
        changed.push(path);
      }
    } catch (e) {
      console.warn("could not update links in", path, e); // one unreadable note must not stop the rest
    }
  }
  return changed;
}
