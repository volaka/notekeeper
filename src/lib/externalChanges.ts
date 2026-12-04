import { watch, type UnwatchFn } from "@tauri-apps/plugin-fs";

// ---- pure decision logic (tested in externalChanges.test.ts) ----

const norm = (p: string) => p.replace(/\\/g, "/");

// Files the app writes itself are reported by the watcher too; remember them for a short while.
export const SELF_WRITE_MS = 2000;
const selfWrites = new Map<string, number>();

export function recordSelfWrite(path: string, now = Date.now()): void {
  selfWrites.set(norm(path), now);
}

export function isSelfWrite(path: string, writes: Map<string, number>, now: number, windowMs = SELF_WRITE_MS): boolean {
  const t = writes.get(norm(path));
  return t !== undefined && now - t <= windowMs;
}

// Paths inside a dot-folder/dot-file (like .trash) or temp files of atomic saves are not notes.
export function isIgnoredPath(root: string, path: string): boolean {
  const r = norm(root).replace(/\/+$/, "");
  let p = norm(path);
  if (p.startsWith(r + "/")) p = p.slice(r.length + 1);
  const parts = p.split("/").filter(Boolean);
  if (parts.some((s) => s.startsWith("."))) return true;
  return /\.tmp$/i.test(parts[parts.length - 1] ?? "");
}

// Should a watcher event (with these paths) cause a refresh?
export function isRelevantEvent(root: string, paths: string[], writes: Map<string, number>, now: number): boolean {
  return paths.some((p) => !isIgnoredPath(root, p) && !isSelfWrite(p, writes, now));
}

export type DiskState = "same" | "changed" | "gone";

// known = mtime when the app last read/wrote the file; disk = mtime now (null = file is missing).
export function diskState(known: number | null, disk: number | null): DiskState {
  if (disk === null) return "gone";
  if (known === null || disk === known) return "same";
  return "changed";
}

// ---- watcher ----

// Watches the notes folder; calls onChange (debounced) when something other than the app's own saves changed.
export async function watchNotes(root: string, onChange: () => void, debounceMs = 400): Promise<UnwatchFn> {
  let timer: number | undefined;
  const unwatch = await watch(
    root,
    (event) => {
      if (!isRelevantEvent(root, event.paths, selfWrites, Date.now())) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(onChange, debounceMs);
    },
    { recursive: true }
  );
  return () => {
    window.clearTimeout(timer);
    unwatch();
  };
}

// Editors listen for this to re-check their file right away (instead of waiting for the next poll).
export const EXTERNAL_CHANGE_EVENT = "notekeeper-external-change";
