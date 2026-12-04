import { join } from "@tauri-apps/api/path";
import { exists, mkdir, readDir, readTextFile, remove, rename } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";
import { HISTORY, parseSnapshotName, pruneList, relativeTo, shouldSnapshot, snapshotName, sortSnapshots } from "./history";

// Updated by App from the settings (like linkTitleSettings).
export const historySettings = { intervalMs: 5 * 60_000, keep: 50 };

async function dirFor(root: string, notePath: string): Promise<string | null> {
  const rel = relativeTo(root, notePath);
  return rel ? join(root, HISTORY, ...rel.split("/")) : null;
}

// Snapshot file names of a note, newest first.
export async function listSnapshots(root: string, notePath: string): Promise<string[]> {
  const dir = await dirFor(root, notePath);
  if (!dir || !(await exists(dir))) return [];
  return sortSnapshots((await readDir(dir)).map((e) => e.name));
}

export async function readSnapshot(root: string, notePath: string, name: string): Promise<string> {
  return readTextFile(await join((await dirFor(root, notePath))!, name));
}

// Saves `text` (the version about to be replaced) as a snapshot. Without `force` this is throttled.
// Unchanged text (same as the newest snapshot) is always skipped. Returns true when a snapshot was written.
export async function snapshotText(root: string, notePath: string, text: string, force = false): Promise<boolean> {
  if (text.trim() === "") return false;
  const dir = await dirFor(root, notePath);
  if (!dir) return false;
  const names = (await exists(dir)) ? sortSnapshots((await readDir(dir)).map((e) => e.name)) : [];
  const now = Date.now();
  const last = names[0] ? (parseSnapshotName(names[0])?.getTime() ?? null) : null;
  if (!force && !shouldSnapshot(last, now, historySettings.intervalMs)) return false;
  if (names[0] && (await readTextFile(await join(dir, names[0]))) === text) return false;
  await mkdir(dir, { recursive: true });
  const base = snapshotName(new Date(now)).replace(/\.md$/, "");
  let file = `${base}.md`;
  for (let i = 2; await exists(await join(dir, file)); i++) file = `${base}-${i}.md`;
  await writeTextAtomic(await join(dir, file), text);
  for (const old of pruneList([file, ...names], historySettings.keep)) await remove(await join(dir, old)).catch(() => {});
  return true;
}

// Called by the editor right before it overwrites the note. Never throws: history must not block saving.
export async function snapshotBeforeSave(root: string, notePath: string): Promise<void> {
  try {
    if (await exists(notePath)) await snapshotText(root, notePath, await readTextFile(notePath));
  } catch (e) {
    console.warn("could not snapshot", notePath, e);
  }
}

// The history of a moved/renamed note (or of every note in a moved folder) moves along. Never throws.
export async function moveHistory(root: string, oldPath: string, newPath: string): Promise<void> {
  try {
    const from = await dirFor(root, oldPath);
    const to = await dirFor(root, newPath);
    if (!from || !to || from === to || !(await exists(from))) return;
    if (from.toLowerCase() !== to.toLowerCase() && (await exists(to))) await remove(to, { recursive: true }); // stale history of a gone note
    await mkdir(await join(to, ".."), { recursive: true });
    await rename(from, to);
  } catch (e) {
    console.warn("could not move history", oldPath, e);
  }
}

// Removes the history of a note or folder. Never throws.
export async function deleteHistory(root: string, path: string): Promise<void> {
  try {
    const dir = await dirFor(root, path);
    if (dir && (await exists(dir))) await remove(dir, { recursive: true });
  } catch (e) {
    console.warn("could not delete history", path, e);
  }
}
