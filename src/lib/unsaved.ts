// Note text that has been typed but is not on disk yet. The editor keeps it up to date; the error
// screen reads it, so a crash during a failing or blocked save does not take the text with it.
export type UnsavedNote = { path: string; text: string };

let notes: readonly UnsavedNote[] = [];
const listeners = new Set<() => void>();

function set(next: readonly UnsavedNote[]) {
  notes = next;
  listeners.forEach((fn) => fn());
}

export function holdUnsaved(path: string, text: string) {
  const entry = { path, text };
  set(notes.some((n) => n.path === path) ? notes.map((n) => (n.path === path ? entry : n)) : [...notes, entry]);
}

export function releaseUnsaved(path: string) {
  if (notes.some((n) => n.path === path)) set(notes.filter((n) => n.path !== path));
}

export const unsavedNotes = () => notes;

export function subscribeUnsaved(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
