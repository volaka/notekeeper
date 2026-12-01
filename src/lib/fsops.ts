import { basename, dirname, join } from "@tauri-apps/api/path";
import { exists, mkdir, remove, rename } from "@tauri-apps/plugin-fs";

const norm = (p: string) => p.replace(/\\/g, "/");

// true when child is parent itself or lives somewhere under it
export function isInside(child: string, parent: string): boolean {
  const c = norm(child);
  const p = norm(parent);
  return c === p || c.startsWith(p + "/");
}

export function validName(raw: string): string {
  const name = raw.trim();
  if (!name) throw new Error("Name can't be empty.");
  if (/[\\/:*?"<>|]/.test(name)) throw new Error('Name can\'t contain any of \\ / : * ? " < > |');
  if (name.startsWith(".")) throw new Error("Name can't start with a dot.");
  return name;
}

export async function createFolder(dir: string): Promise<string> {
  for (let i = 1; ; i++) {
    const path = await join(dir, i === 1 ? "New folder" : `New folder ${i}`);
    if (!(await exists(path))) {
      await mkdir(path);
      return path;
    }
  }
}

// Notes are named after their title, so renaming a note renames its .md file.
export async function renameEntry(path: string, kind: "folder" | "note", raw: string): Promise<string> {
  const base = validName(kind === "note" ? raw.trim().replace(/\.md$/i, "") : raw);
  const target = await join(await dirname(path), kind === "note" ? `${base}.md` : base);
  if (target === path) return path;
  // macOS is case-insensitive: a case-only rename must not look like a clash
  if (target.toLowerCase() !== path.toLowerCase() && (await exists(target))) {
    throw new Error(`"${base}" already exists here.`);
  }
  await rename(path, target);
  return target;
}

export async function moveEntry(path: string, destDir: string): Promise<string> {
  if (isInside(destDir, path)) throw new Error("Can't move a folder into itself.");
  const name = await basename(path);
  const target = await join(destDir, name);
  if (target === path) return path;
  if (await exists(target)) throw new Error(`"${name}" already exists in that folder.`);
  await rename(path, target);
  return target;
}

// Permanent: there is no trash.
export async function deleteEntry(path: string, kind: "folder" | "note"): Promise<void> {
  await remove(path, { recursive: kind === "folder" });
}
