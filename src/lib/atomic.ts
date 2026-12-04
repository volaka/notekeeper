import { remove, rename, writeTextFile } from "@tauri-apps/plugin-fs";
import { recordSelfWrite } from "./externalChanges";

// Writes to "<file>.tmp" and renames it over the file, so a crash or power loss in the middle of a save
// leaves the old content in place instead of an empty or cut-off file.
// Writes to the same file run one after another (they share the .tmp name).
const chains = new Map<string, Promise<void>>();

async function write(path: string, text: string): Promise<void> {
  const tmp = `${path}.tmp`;
  try {
    await writeTextFile(tmp, text);
    recordSelfWrite(path); // so the folder watcher doesn't report our own save as an external change
    await rename(tmp, path);
    recordSelfWrite(path);
  } catch (e) {
    await remove(tmp).catch(() => {});
    throw e;
  }
}

export function writeTextAtomic(path: string, text: string): Promise<void> {
  const run = (chains.get(path) ?? Promise.resolve()).then(() => write(path, text));
  const tail = run.catch(() => {});
  chains.set(path, tail);
  void tail.then(() => {
    if (chains.get(path) === tail) chains.delete(path);
  });
  return run;
}
