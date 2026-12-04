import { describe, expect, it } from "vitest";
import { addMonths, findDates, formatNoteDate, monthGrid, toIso } from "./dates";

const found = (text: string) => findDates(text).map((f) => text.slice(f.from, f.to));

describe("dates in note text", () => {
  it("finds dates in a sentence", () =>
    expect(found("2026-12-03: call (2026-12-04), done 2026-12-05.")).toEqual(["2026-12-03", "2026-12-04", "2026-12-05"]));
  it("ignores dates that do not exist", () => expect(found("2026-02-30 2026-13-01 2026-00-10")).toEqual([]));
  it("ignores file names, paths and timestamps", () =>
    expect(found("2026-12-03.md log/2026-12-03 backup-2026-12-03 2026-12-03T10:00 12026-12-03")).toEqual([]));
  it("keeps the written day", () => expect(formatNoteDate(findDates("2026-12-03")[0].date, "en-US")).toBe("Thu, Dec 3, 2026"));
});

describe("calendar", () => {
  it("writes a date back as it was read", () => expect(toIso(findDates("2026-01-05")[0].date)).toBe("2026-01-05"));
  it("starts the grid on the first day of the week", () => {
    const month = new Date(2026, 11, 15); // 1 Dec 2026 is a Tuesday
    expect(toIso(monthGrid(month, 1)[0])).toBe("2026-11-30");
    expect(toIso(monthGrid(month, 0)[0])).toBe("2026-11-29");
    expect(monthGrid(month, 1)).toHaveLength(42);
  });
  it("stays within the month when moving by months", () => {
    expect(toIso(addMonths(new Date(2026, 0, 31), 1))).toBe("2026-02-28");
    expect(toIso(addMonths(new Date(2026, 0, 15), -1))).toBe("2025-12-15");
  });
});
