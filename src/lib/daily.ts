// Pure logic for daily notes and templates (no file access here).
import { toIso } from "./dates";
import { parseNote, serializeNote, type Note } from "./frontmatter";

export const DEFAULT_DAILY_FOLDER = "Daily";
export const DEFAULT_TEMPLATES_FOLDER = "Templates";

// "Daily", " /Journal//2026/ " -> ["Journal", "2026"]; anything unusable falls back to the default.
export function folderSegments(raw: unknown, fallback: string): string[] {
  const parts = (typeof raw === "string" ? raw : "")
    .replace(/\\/g, "/")
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.some((s) => s === "." || s === ".." || s.startsWith(".") || /[:*?"<>|]/.test(s))) return [fallback];
  return parts;
}

// Where a day's note lives, relative to the notes folder: ["Daily", "2026-12-04.md"]
export const dailyRelPath = (folder: unknown, date: Date): string[] => [...folderSegments(folder, DEFAULT_DAILY_FOLDER), `${toIso(date)}.md`];

export const prettyDate = (date: Date, locale?: string) =>
  date.toLocaleDateString(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" });

export const timeOf = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export type PlaceholderValues = { title: string; date: Date; now?: Date };

// {{title}} {{date}} (YYYY-MM-DD) {{time}} (HH:mm) {{datetime}} (YYYY-MM-DD HH:mm). Unknown placeholders stay as written.
export function fillPlaceholders(text: string, v: PlaceholderValues): string {
  const date = toIso(v.date);
  const time = timeOf(v.now ?? new Date());
  const values: Record<string, string> = { title: v.title, date, time, datetime: `${date} ${time}` };
  return text.replace(/\{\{\s*(title|date|time|datetime)\s*\}\}/gi, (_, k: string) => values[k.toLowerCase()]);
}

function fillDeep(value: unknown, v: PlaceholderValues): unknown {
  if (typeof value === "string") return fillPlaceholders(value, v);
  if (Array.isArray(value)) return value.map((x) => fillDeep(x, v));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, fillDeep(x, v)]));
  return value;
}

// A template file's text turned into the new note's text. Frontmatter (labels, icon, ...) is kept, with placeholders filled in values.
export function applyTemplate(templateText: string, v: PlaceholderValues): string {
  const t = parseNote(templateText);
  const note: Note = { frontmatter: fillDeep(t.frontmatter, v) as Record<string, unknown>, body: fillPlaceholders(t.body, v) };
  return serializeNote(note);
}

// Text of a day's note when no template is used.
export const defaultDailyText = (date: Date, locale?: string) => `# ${prettyDate(date, locale)}\n\n`;
