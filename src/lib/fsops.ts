import { basename, join } from "@tauri-apps/api/path";
import { exists, mkdir, readDir, readTextFile, remove, rename, writeTextFile } from "@tauri-apps/plugin-fs";
import { assetsFolderName, noteBaseOf, noteDirOf } from "./assets";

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

// "base.ext", "base 2.ext", "base 3.ext", ... first one that doesn't exist in dir
async function uniqueChild(dir: string, base: string, ext: string): Promise<string> {
  for (let i = 1; ; i++) {
    const path = await join(dir, `${base}${i > 1 ? ` ${i}` : ""}${ext}`);
    if (!(await exists(path))) return path;
  }
}

export async function createFolder(dir: string): Promise<string> {
  const path = await uniqueChild(dir, "New folder", "");
  await mkdir(path);
  return path;
}

// Moves/renames a note file together with its "<name>.assets" image folder,
// and fixes the image links inside the note when its name changes.
export async function relocateNote(oldPath: string, newPath: string): Promise<void> {
  const oldName = noteBaseOf(oldPath);
  const newName = noteBaseOf(newPath);
  const oldAssets = await join(noteDirOf(oldPath), assetsFolderName(oldName));
  const newAssets = await join(noteDirOf(newPath), assetsFolderName(newName));
  const hasAssets = await exists(oldAssets);
  // case-only rename on a case-insensitive disk: "new" assets folder is the old one
  if (hasAssets && oldAssets.toLowerCase() !== newAssets.toLowerCase() && (await exists(newAssets))) {
    throw new Error(`"${assetsFolderName(newName)}" already exists in the destination.`);
  }
  await rename(oldPath, newPath);
  if (!hasAssets) return;
  if (oldAssets !== newAssets) await rename(oldAssets, newAssets);
  if (oldName !== newName) {
    const from = encodeURIComponent(assetsFolderName(oldName)) + "/";
    const to = encodeURIComponent(assetsFolderName(newName)) + "/";
    const text = await readTextFile(newPath);
    if (text.includes(from)) await writeTextFile(newPath, text.split(from).join(to));
  }
}

// Notes are named after their title, so renaming a note renames its .md file.
export async function renameEntry(path: string, kind: "folder" | "note", raw: string): Promise<string> {
  const base = validName(kind === "note" ? raw.trim().replace(/\.md$/i, "") : raw);
  const target = await join(noteDirOf(path), kind === "note" ? `${base}.md` : base);
  if (target === path) return path;
  // macOS is case-insensitive: a case-only rename must not look like a clash
  if (target.toLowerCase() !== path.toLowerCase() && (await exists(target))) {
    throw new Error(`"${base}" already exists here.`);
  }
  if (kind === "note") await relocateNote(path, target);
  else await rename(path, target);
  return target;
}

export async function moveEntry(path: string, destDir: string, kind: "folder" | "note"): Promise<string> {
  if (isInside(destDir, path)) throw new Error("Can't move a folder into itself.");
  const name = await basename(path);
  const target = await join(destDir, name);
  if (target === path) return path;
  if (await exists(target)) throw new Error(`"${name}" already exists in that folder.`);
  if (kind === "note") await relocateNote(path, target);
  else await rename(path, target);
  return target;
}

// ---- Trash: a hidden ".trash" folder in the notes root ----

export const TRASH = ".trash";
export type TrashItem = { name: string; path: string; kind: "note" | "folder" };

const extFor = (kind: "note" | "folder") => (kind === "note" ? ".md" : "");
const baseFor = (name: string, kind: "note" | "folder") => (kind === "note" ? name.replace(/\.md$/i, "") : name);

export async function trashEntry(root: string, path: string, kind: "note" | "folder"): Promise<void> {
  const trash = await join(root, TRASH);
  await mkdir(trash, { recursive: true });
  const target = await uniqueChild(trash, baseFor(await basename(path), kind), extFor(kind));
  if (kind === "note") await relocateNote(path, target);
  else await rename(path, target);
}

export async function listTrash(root: string): Promise<TrashItem[]> {
  const dir = await join(root, TRASH);
  if (!(await exists(dir))) return [];
  const items: TrashItem[] = [];
  for (const e of await readDir(dir)) {
    const path = await join(dir, e.name);
    if (e.isDirectory && !e.name.toLowerCase().endsWith(".assets")) items.push({ name: e.name, path, kind: "folder" });
    else if (e.isFile && e.name.toLowerCase().endsWith(".md")) items.push({ name: baseFor(e.name, "note"), path, kind: "note" });
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

// Restores to the top level of the notes folder (the original location isn't tracked).
export async function restoreEntry(root: string, item: TrashItem): Promise<void> {
  const target = await uniqueChild(root, item.name, extFor(item.kind));
  if (item.kind === "note") await relocateNote(item.path, target);
  else await rename(item.path, target);
}

export async function purgeEntry(item: TrashItem): Promise<void> {
  if (item.kind === "folder") {
    await remove(item.path, { recursive: true });
    return;
  }
  const assets = await join(noteDirOf(item.path), assetsFolderName(noteBaseOf(item.path)));
  await remove(item.path);
  if (await exists(assets)) await remove(assets, { recursive: true });
}

export async function emptyTrash(root: string): Promise<void> {
  const dir = await join(root, TRASH);
  if (await exists(dir)) await remove(dir, { recursive: true });
}
