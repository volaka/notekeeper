import { join } from "@tauri-apps/api/path";
import { exists, readTextFile } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";
import { ensureLabel, isLabelId, parseRegistry, setLabelColor, type Registry } from "./labelRegistry";
import { flattenNotes, normalizeLabel } from "./labels";
import { labelsOf, listTree, readNote, writeNote } from "./notes";

// <notes folder>/labels.json
export async function readRegistry(root: string): Promise<Registry> {
  const file = await join(root, "labels.json");
  if (!(await exists(file))) return {};
  try {
    return parseRegistry(await readTextFile(file));
  } catch (e) {
    throw new Error(`labels.json could not be read, so labels can't be changed until it is fixed (${e instanceof Error ? e.message : e}).`);
  }
}

// Changes run one after another, each on the file as it is on disk now.
let queue: Promise<unknown> = Promise.resolve();
export function updateRegistry(root: string, change: (reg: Registry) => Registry): Promise<Registry> {
  const run = queue.then(async () => {
    const before = await readRegistry(root);
    const after = change(before);
    if (after !== before) await writeTextAtomic(await join(root, "labels.json"), JSON.stringify(after, null, 2) + "\n");
    return after;
  });
  queue = run.catch(() => {});
  return run;
}

// IDs for label names, creating the missing ones.
export async function idsFor(root: string, names: string[]): Promise<{ reg: Registry; ids: Map<string, string> }> {
  const ids = new Map<string, string>();
  const reg = await updateRegistry(root, (current) => {
    let next = current;
    for (const name of names) {
      const path = normalizeLabel(name);
      if (!path) continue;
      const made = ensureLabel(next, path);
      next = made.reg;
      ids.set(name, made.id);
    }
    return next;
  });
  return { reg, ids };
}

// Notes that still carry label names instead of IDs.
export async function notesToConvert(root: string): Promise<string[]> {
  return flattenNotes(await listTree(root))
    .filter((n) => n.labels.some((l) => !isLabelId(l)))
    .map((n) => n.path);
}

// Colors that used to live in config.json (by name). A color already in labels.json wins.
export function moveColors(root: string, colors: Record<string, string>): Promise<Registry> {
  return updateRegistry(root, (current) => {
    let next = current;
    for (const [name, color] of Object.entries(colors)) {
      const made = ensureLabel(next, name);
      next = made.reg[made.id].color ? made.reg : setLabelColor(made.reg, name, color);
    }
    return next;
  });
}

// Replaces names with IDs in the given notes. Returns how many could not be rewritten.
export async function convertNotes(root: string, paths: string[]): Promise<number> {
  let failed = 0;
  for (const path of paths) {
    try {
      const note = await readNote(path);
      const refs = labelsOf(note.frontmatter);
      const { ids } = await idsFor(root, refs.filter((r) => !isLabelId(r))); // labels.json first, then the note
      const labels = [...new Set(refs.map((r) => ids.get(r) ?? r))];
      await writeNote(path, { frontmatter: { ...note.frontmatter, labels }, body: note.body });
    } catch (e) {
      console.warn("could not convert labels in", path, e);
      failed++;
    }
  }
  return failed;
}
