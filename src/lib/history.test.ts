import { describe, expect, it } from "vitest";
import { lineDiff, parseSnapshotName, pruneList, relativeTo, shouldSnapshot, snapshotName, sortSnapshots } from "./history";

describe("snapshot names", () => {
  it("round-trips", () => {
    const d = new Date(2026, 11, 4, 10, 15, 30);
    expect(snapshotName(d)).toBe("2026-12-04T10-15-30.md");
    expect(parseSnapshotName("2026-12-04T10-15-30.md")?.getTime()).toBe(d.getTime());
    expect(parseSnapshotName("2026-12-04T10-15-30-2.md")?.getTime()).toBe(d.getTime());
  });
  it("rejects other files", () => {
    expect(parseSnapshotName("notes.md")).toBeNull();
    expect(parseSnapshotName("2026-12-04.md")).toBeNull();
  });
  it("sorts newest first and drops junk", () => {
    expect(sortSnapshots(["2026-01-01T00-00-00.md", "x.txt", "2026-03-01T00-00-00.md"])).toEqual([
      "2026-03-01T00-00-00.md",
      "2026-01-01T00-00-00.md",
    ]);
  });
});

describe("throttling", () => {
  it("snapshots when there is none, or the interval has passed", () => {
    expect(shouldSnapshot(null, 1000, 300000)).toBe(true);
    expect(shouldSnapshot(1000, 2000, 300000)).toBe(false);
    expect(shouldSnapshot(1000, 301000, 300000)).toBe(true);
    expect(shouldSnapshot(5000, 1000, 300000)).toBe(true); // clock went back
  });
});

describe("pruneList", () => {
  const names = ["2026-01-01T00-00-00.md", "2026-01-02T00-00-00.md", "2026-01-03T00-00-00.md", "2026-01-04T00-00-00.md"];
  it("returns the oldest beyond the limit", () => {
    expect(pruneList(names, 2)).toEqual(["2026-01-02T00-00-00.md", "2026-01-01T00-00-00.md"]);
    expect(pruneList(names, 10)).toEqual([]);
  });
  it("always keeps at least one", () => {
    expect(pruneList(names, 0)).toHaveLength(3);
  });
});

describe("relativeTo", () => {
  it("gives the path below the root", () => {
    expect(relativeTo("/n", "/n/a/b.md")).toBe("a/b.md");
    expect(relativeTo("/n/", "/n/b.md")).toBe("b.md");
    expect(relativeTo("C:\\n", "C:\\n\\a\\b.md")).toBe("a/b.md");
    expect(relativeTo("/n", "/other/b.md")).toBeNull();
  });
});

describe("lineDiff", () => {
  it("marks changes", () => {
    expect(lineDiff("a\nb\nc", "a\nx\nc")).toEqual([
      { kind: "same", text: "a" },
      { kind: "del", text: "b" },
      { kind: "add", text: "x" },
      { kind: "same", text: "c" },
    ]);
  });
  it("handles insertions in the middle", () => {
    const d = lineDiff("a\nb\nc\nd", "a\nc\nq\nd");
    expect(d.filter((l) => l.kind === "del").map((l) => l.text)).toEqual(["b"]);
    expect(d.filter((l) => l.kind === "add").map((l) => l.text)).toEqual(["q"]);
  });
  it("handles empty sides and equal text", () => {
    expect(lineDiff("", "a")).toEqual([{ kind: "add", text: "a" }]);
    expect(lineDiff("a", "")).toEqual([{ kind: "del", text: "a" }]);
    expect(lineDiff("a\nb", "a\nb").every((l) => l.kind === "same")).toBe(true);
  });
});
