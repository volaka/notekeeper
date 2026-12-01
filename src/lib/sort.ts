import type { SortMode } from "./config";
import type { TreeNode } from "./notes";
import type { NoteNode } from "./labels";

export function sortNotes(notes: NoteNode[], mode: SortMode): NoteNode[] {
  return [...notes].sort((a, b) => (mode === "modified" ? b.mtime - a.mtime : 0) || a.name.localeCompare(b.name));
}

// Folders first (by name), notes by name or newest-modified first.
export function sortTree(nodes: TreeNode[], mode: SortMode): TreeNode[] {
  const folders = nodes.filter((n) => n.kind === "folder");
  const notes = nodes.filter((n): n is NoteNode => n.kind === "note");
  return [
    ...folders
      .map((f) => (f.kind === "folder" ? { ...f, children: sortTree(f.children, mode) } : f))
      .sort((a, b) => a.name.localeCompare(b.name)),
    ...sortNotes(notes, mode),
  ];
}

export function formatDate(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, sameYear ? { month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" });
}
