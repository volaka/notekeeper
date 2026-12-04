import { describe, expect, it } from "vitest";
import { applyTemplate, dailyRelPath, defaultDailyText, fillPlaceholders, folderSegments } from "./daily";

const day = new Date(2026, 11, 4);
const now = new Date(2026, 11, 9, 7, 5);

describe("placeholders", () => {
  it("fills all of them", () =>
    expect(fillPlaceholders("{{title}} {{date}} {{time}} {{datetime}} {{ Title }}", { title: "Hi", date: day, now })).toBe(
      "Hi 2026-12-04 07:05 2026-12-04 07:05 Hi"
    ));
  it("leaves unknown ones", () => expect(fillPlaceholders("{{nope}}", { title: "x", date: day, now })).toBe("{{nope}}"));
});

describe("applyTemplate", () => {
  it("keeps frontmatter and fills both parts", () => {
    const out = applyTemplate("---\nlabels:\n  - meeting\nicon: x\nsummary: '{{date}}'\n---\n\n# {{title}}\n", { title: "Sync", date: day, now });
    expect(out).toContain("labels:\n  - meeting");
    expect(out).toContain("icon: x");
    expect(out).toContain("2026-12-04");
    expect(out.endsWith("# Sync\n")).toBe(true);
  });
  it("works without frontmatter", () => expect(applyTemplate("# {{title}}", { title: "A", date: day, now })).toBe("# A"));
});

describe("daily paths", () => {
  it("default folder", () => expect(dailyRelPath(undefined, day)).toEqual(["Daily", "2026-12-04.md"]));
  it("nested folder", () => expect(dailyRelPath(" /Journal//2026/ ", day)).toEqual(["Journal", "2026", "2026-12-04.md"]));
  it("rejects traversal", () => expect(folderSegments("../x", "Daily")).toEqual(["Daily"]));
  it("default text has the pretty date as heading", () => expect(defaultDailyText(day, "en-US")).toBe("# Friday, December 4, 2026\n\n"));
});
