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

// Short date for a note row: the closer the date, the more precise.
// Today: time. Yesterday. Last 6 days: weekday. This year: "Nov 3". Older: "Nov 3, 2025".
export function formatDate(ms: number, now = new Date(), locale?: string): string {
  if (!ms) return "";
  const d = new Date(ms);
  // calendar days, not 24-hour spans; counted in UTC so a daylight saving change can't skew them
  const day = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 86_400_000;
  const age = day(now) - day(d);
  if (age === 0) return d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  if (age === 1) return "Yesterday";
  if (age > 1 && age < 7) return d.toLocaleDateString(locale, { weekday: "short" });
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString(locale, { month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
}

// Complete date and time, shown when hovering a short date.
export function formatFullDate(ms: number, locale?: string): string {
  if (!ms) return "";
  return new Date(ms).toLocaleString(locale, { dateStyle: "full", timeStyle: "short" });
}
