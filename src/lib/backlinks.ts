import { readTextFile, stat } from "@tauri-apps/plugin-fs";
import type { NoteNode } from "./labels";
import { dirName, noteLinkTargets } from "./links";

// Links of each note, remembered until the file's modified time changes (so only changed notes are re-read).
const cache = new Map<string, { mtime: number; targets: string[] }>();

// Notes that link to `target`.
export async function findBacklinks(root: string, notes: NoteNode[], target: string): Promise<NoteNode[]> {
  const found: NoteNode[] = [];
  for (const n of notes) {
    if (n.path === target) continue;
    try {
      const mtime = (await stat(n.path)).mtime?.getTime() ?? 0;
      let entry = cache.get(n.path);
      if (!entry || entry.mtime !== mtime) {
        entry = { mtime, targets: noteLinkTargets(await readTextFile(n.path), dirName(n.path), root) };
        cache.set(n.path, entry);
      }
      if (entry.targets.includes(target)) found.push(n);
    } catch {
      // unreadable or just deleted: it links to nothing
    }
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}
