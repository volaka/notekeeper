import { describe, expect, it } from "vitest";
import { formatDate } from "./sort";

describe("formatDate", () => {
  const now = new Date(2026, 11, 4, 15, 0); // Friday
  const show = (...at: [number, number, number, number?, number?]) => formatDate(new Date(...at).getTime(), now, "en-US");

  it("shows the time for today", () => expect(show(2026, 11, 4, 9, 5)).toMatch(/^9:05\sAM$/));
  it("goes by calendar day for yesterday", () => expect(show(2026, 11, 3, 23, 59)).toBe("Yesterday"));
  it("shows the weekday within the last week", () => {
    expect(show(2026, 11, 2)).toBe("Wed");
    expect(show(2026, 10, 28)).toBe("Sat");
  });
  it("shows month and day from a week ago", () => expect(show(2026, 10, 27)).toBe("Nov 27"));
  it("adds the year for older dates", () => expect(show(2025, 10, 27)).toBe("Nov 27, 2025"));
  it("shows a date, not a weekday, for the future", () => expect(show(2026, 11, 5)).toBe("Dec 5"));
  it("is empty when the time is unknown", () => expect(formatDate(0, now)).toBe(""));
});
