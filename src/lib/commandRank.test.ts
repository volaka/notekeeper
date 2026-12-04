import { describe, expect, it } from "vitest";
import { availableCommands, formatShortcut, pushRecent, rankCommands } from "./commandRank";

const c = (id: string, title = id, when?: () => boolean) => ({ id, title, when });
const list = [c("a", "New note"), c("b", "New folder"), c("c", "Open settings"), c("d", "Toggle theme")];

describe("availableCommands", () => {
  it("drops commands whose when() is false or throws", () => {
    const got = availableCommands([
      c("x", "X", () => false),
      c("y", "Y", () => true),
      c("z", "Z", () => {
        throw new Error("no");
      }),
      c("w"),
    ]);
    expect(got.map((g) => g.id)).toEqual(["y", "w"]);
  });
});

describe("pushRecent", () => {
  it("moves to front, dedupes and caps", () => {
    expect(pushRecent(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
    expect(pushRecent(["a", "b"], "z", 2)).toEqual(["z", "a"]);
  });
});

describe("rankCommands", () => {
  it("keeps registration order without recents", () => {
    expect(rankCommands(list, "", []).map((x) => x.id)).toEqual(["a", "b", "c", "d"]);
  });
  it("floats recents to the top, most recent first", () => {
    expect(rankCommands(list, "", ["d", "b"]).map((x) => x.id)).toEqual(["d", "b", "a", "c"]);
  });
  it("filters fuzzily", () => {
    expect(rankCommands(list, "nnt", []).map((x) => x.id)).toEqual(["a"]);
    expect(rankCommands(list, "zzz", [])).toEqual([]);
  });
  it("uses recency to order equal matches", () => {
    expect(rankCommands(list, "new", [])[0].id).toBe("a");
    expect(rankCommands(list, "new", ["b"])[0].id).toBe("b");
  });
  it("honors the limit", () => expect(rankCommands(list, "", [], 2)).toHaveLength(2));
});

describe("formatShortcut", () => {
  it("formats for mac and others", () => {
    expect(formatShortcut("Mod+Shift+P", true)).toBe("⌘⇧P");
    expect(formatShortcut("Mod+Shift+P", false)).toBe("Ctrl+Shift+P");
    expect(formatShortcut("F2", true)).toBe("F2");
  });
});
