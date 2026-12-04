import { describe, expect, it } from "vitest";
import { activeHeading, headingsOf } from "./outline";

const h = (level: number, text?: string) => ({ type: "heading", attrs: { level }, content: text ? [{ type: "text", text }] : [] });
const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });

describe("headingsOf", () => {
  it("lists headings in order with levels and indexes", () => {
    const doc = { type: "doc", content: [h(1, "A"), p("x"), h(3, "B"), h(2, "C")] };
    expect(headingsOf(doc)).toEqual([
      { level: 1, text: "A", index: 0 },
      { level: 3, text: "B", index: 1 },
      { level: 2, text: "C", index: 2 },
    ]);
  });
  it("joins marked text and finds nested headings", () => {
    const doc = {
      type: "doc",
      content: [{ type: "blockquote", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Bo" }, { type: "text", text: "ld" }] }] }],
    };
    expect(headingsOf(doc)).toEqual([{ level: 2, text: "Bold", index: 0 }]);
  });
  it("keeps empty headings and handles no headings", () => {
    expect(headingsOf({ type: "doc", content: [h(1), p("a")] })).toEqual([{ level: 1, text: "", index: 0 }]);
    expect(headingsOf({ type: "doc" })).toEqual([]);
  });
});

describe("activeHeading", () => {
  it("picks the last heading above the line", () => {
    expect(activeHeading([-200, -10, 50, 300], 20)).toBe(1);
  });
  it("falls back to the first", () => {
    expect(activeHeading([100, 300], 20)).toBe(0);
    expect(activeHeading([], 20)).toBe(0);
  });
});
