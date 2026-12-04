// Dates written as YYYY-MM-DD inside note text, and how they are displayed.

export type FoundDate = { from: number; to: number; date: Date };

// Not part of something longer: file names, paths, versions and timestamps stay as written.
const ISO_DATE = /(?<![\p{L}\p{N}_\-/.:])(\d{4})-(\d{2})-(\d{2})(?![\p{L}\p{N}_\-/]|[.:]\p{N}|\.\p{L})/gu;

export function findDates(text: string): FoundDate[] {
  return [...text.matchAll(ISO_DATE)].flatMap((m) => {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const date = new Date(y, mo - 1, d); // local, so the day can't shift with the time zone
    // 2026-02-30 would roll over into March: not a date, leave it alone
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return [];
    return [{ from: m.index, to: m.index + m[0].length, date }];
  });
}

export const formatNoteDate = (date: Date, locale?: string) =>
  date.toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

export const toIso = (d: Date) =>
  `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Same day in another month; 31 Jan + 1 month is the last day of February, not early March.
export function addMonths(d: Date, n: number): Date {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  return new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate()));
}

// Six full weeks covering the month. firstDay: 0 = Sunday, 1 = Monday, ...
export function monthGrid(month: Date, firstDay: number): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -((first.getDay() - firstDay + 7) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
