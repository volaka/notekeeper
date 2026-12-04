import { describe, expect, it } from "vitest";
import { countLabel, findRanges, stepIndex } from "./findMatches";

describe("findRanges", () => {
  it("finds every occurrence, case-insensitively by default", () => {
    expect(findRanges("Foo foo FOO", ["foo"], false)).toEqual([
      { from: 0, to: 3 },
      { from: 4, to: 7 },
      { from: 8, to: 11 },
    ]);
  });
  it("respects case sensitivity", () => {
    expect(findRanges("Foo foo FOO", ["foo"], true)).toEqual([{ from: 4, to: 7 }]);
  });
  it("does not overlap a term with itself", () => {
    expect(findRanges("aaaa", ["aa"], true)).toEqual([
      { from: 0, to: 2 },
      { from: 2, to: 4 },
    ]);
  });
  it("merges overlapping hits of different terms", () => {
    expect(findRanges("foobar", ["foo", "oba"], false)).toEqual([{ from: 0, to: 5 }]);
  });
  it("treats regex characters literally", () => {
    expect(findRanges("a.b axb", ["a.b"], false)).toEqual([{ from: 0, to: 3 }]);
  });
  it("ignores empty terms and misses", () => {
    expect(findRanges("abc", [""], false)).toEqual([]);
    expect(findRanges("abc", ["z"], false)).toEqual([]);
  });
});

describe("stepping", () => {
  it("wraps around", () => {
    expect(stepIndex(2, 3, 1)).toBe(0);
    expect(stepIndex(0, 3, -1)).toBe(2);
    expect(stepIndex(0, 0, 1)).toBe(0);
  });
  it("labels the position", () => {
    expect(countLabel(2, 12)).toBe("3/12");
    expect(countLabel(0, 0)).toBe("0/0");
  });
});
