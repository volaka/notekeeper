import { join } from "@tauri-apps/api/path";
import { exists, readDir, readTextFile, stat, writeTextFile } from "@tauri-apps/plugin-fs";
import { parse, stringify } from "yaml";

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
      let labels: string[] = [];
      let pinned = false;
      try {
        const fm = (await readNote(path)).frontmatter;
        labels = labelsOf(fm);
        pinned = fm.pinned === true;
      } catch {
        // unreadable note: list it without labels
      }
      nodes.push({ kind: "note", name: e.name.replace(/\.md$/i, ""), path, labels, pinned, mtime: (await mtimeOf(path)) ?? 0 });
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

export type Note = { frontmatter: Record<string, unknown>; body: string };

const FM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export async function readNote(path: string): Promise<Note> {
  const text = await readTextFile(path);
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

export async function writeNote(path: string, note: Note): Promise<void> {
  const hasFm = Object.keys(note.frontmatter).length > 0;
  const head = hasFm ? `---\n${stringify(note.frontmatter)}---\n\n` : "";
  await writeTextFile(path, head + note.body);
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
