import { join } from "@tauri-apps/api/path";
import { exists, readDir, readTextFile, stat, writeTextFile } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";
import { parseNote, serializeNote, type Note } from "./frontmatter";

export type { Note };

export type TreeNode =
  | { kind: "folder"; name: string; path: string; children: TreeNode[] }
  | { kind: "note"; name: string; path: string; labels: string[]; pinned: boolean; mtime: number };

// Modified time in ms, or null when the file can't be read (deleted, moved, ...).
export async function mtimeOf(path: string): Promise<number | null> {
  try {
    return (await stat(path)).mtime?.getTime() ?? 0;
  } catch {
    return null;
  }
}

// Labels and pin of each note, remembered until its modified time changes:
// the tree is rebuilt often (every time the window gets focus) and must not re-read every file each time.
const metaCache = new Map<string, { mtime: number; labels: string[]; pinned: boolean }>();

// Folders = real directories, notes = .md files.
// Hidden entries and the "<note>.assets" image folders are not shown.
export async function listTree(dir: string): Promise<TreeNode[]> {
  const entries = await readDir(dir);
  const nodes: TreeNode[] = [];
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const path = await join(dir, e.name);
    if (e.isDirectory) {
      if (e.name.toLowerCase().endsWith(".assets")) continue;
      nodes.push({ kind: "folder", name: e.name, path, children: await listTree(path) });
    } else if (e.isFile && e.name.toLowerCase().endsWith(".md")) {
      const mtime = (await mtimeOf(path)) ?? 0;
      let meta = metaCache.get(path);
      if (!meta || meta.mtime !== mtime || mtime === 0) {
        try {
          const fm = (await readNote(path)).frontmatter;
          meta = { mtime, labels: labelsOf(fm), pinned: fm.pinned === true };
          metaCache.set(path, meta);
        } catch {
          meta = { mtime, labels: [], pinned: false }; // unreadable note: list it without labels (and try again next time)
          metaCache.delete(path);
        }
      }
      nodes.push({ kind: "note", name: e.name.replace(/\.md$/i, ""), path, labels: meta.labels, pinned: meta.pinned, mtime });
    }
  }
  return nodes.sort((a, b) =>
    a.kind !== b.kind ? (a.kind === "folder" ? -1 : 1) : a.name.localeCompare(b.name)
  );
}

// Labels live in the frontmatter as `labels: [a, b]`; "/" makes them hierarchical (work/api).
export function labelsOf(fm: Record<string, unknown>): string[] {
  const raw = fm.labels;
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  return list.map((x) => String(x).trim()).filter(Boolean);
}

export async function readNote(path: string): Promise<Note> {
  return parseNote(await readTextFile(path));
}

export async function writeNote(path: string, note: Note): Promise<void> {
  await writeTextAtomic(path, serializeNote(note));
}

// Creates "Untitled.md", "Untitled 2.md", ... in dir.
export async function createNote(dir: string): Promise<string> {
  for (let i = 1; ; i++) {
    const path = await join(dir, i === 1 ? "Untitled.md" : `Untitled ${i}.md`);
    if (!(await exists(path))) {
      await writeTextFile(path, "");
      return path;
    }
  }
}
