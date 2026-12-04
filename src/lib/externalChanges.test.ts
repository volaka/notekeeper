import { describe, expect, it } from "vitest";
import { diskState, isIgnoredPath, isRelevantEvent, isSelfWrite } from "./externalChanges";

describe("isIgnoredPath", () => {
  it("ignores trash, dot entries and temp files", () => {
    expect(isIgnoredPath("/n", "/n/.trash/a.md")).toBe(true);
    expect(isIgnoredPath("/n", "/n/sub/.hidden.md")).toBe(true);
    expect(isIgnoredPath("/n", "/n/a.md.tmp")).toBe(true);
    expect(isIgnoredPath("C:\\n", "C:\\n\\.trash\\a.md")).toBe(true);
  });
  it("keeps normal notes, even if the root itself is in a dot folder", () => {
    expect(isIgnoredPath("/n", "/n/sub/a.md")).toBe(false);
    expect(isIgnoredPath("/home/.x/n", "/home/.x/n/a.md")).toBe(false);
  });
});

describe("self writes", () => {
  const writes = new Map([["/n/a.md", 1000]]);
  it("recognises recent own writes only", () => {
    expect(isSelfWrite("/n/a.md", writes, 1500)).toBe(true);
    expect(isSelfWrite("/n/a.md", writes, 9000)).toBe(false);
    expect(isSelfWrite("/n/b.md", writes, 1500)).toBe(false);
  });
  it("an event is relevant when any path is external", () => {
    expect(isRelevantEvent("/n", ["/n/a.md"], writes, 1500)).toBe(false);
    expect(isRelevantEvent("/n", ["/n/a.md", "/n/b.md"], writes, 1500)).toBe(true);
    expect(isRelevantEvent("/n", ["/n/.trash/x.md"], writes, 1500)).toBe(false);
  });
});

describe("diskState", () => {
  it("detects gone, changed and same", () => {
    expect(diskState(5, null)).toBe("gone");
    expect(diskState(5, 5)).toBe("same");
    expect(diskState(5, 6)).toBe("changed");
    expect(diskState(null, 6)).toBe("same");
  });
});
