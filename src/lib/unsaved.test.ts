import { afterEach, describe, expect, it, vi } from "vitest";
import { holdUnsaved, releaseUnsaved, subscribeUnsaved, unsavedNotes } from "./unsaved";

afterEach(() => unsavedNotes().forEach((n) => releaseUnsaved(n.path)));

describe("text that is not on disk yet", () => {
  it("keeps the latest text of each note until it is released", () => {
    holdUnsaved("/n/a.md", "one");
    holdUnsaved("/n/a.md", "two");
    holdUnsaved("/n/b.md", "bee");
    expect(unsavedNotes()).toEqual([{ path: "/n/a.md", text: "two" }, { path: "/n/b.md", text: "bee" }]);
    releaseUnsaved("/n/a.md");
    expect(unsavedNotes()).toEqual([{ path: "/n/b.md", text: "bee" }]);
  });
  it("tells subscribers about changes, and returns the same list while nothing changes", () => {
    const seen = vi.fn();
    const stop = subscribeUnsaved(seen);
    holdUnsaved("/n/a.md", "one");
    const list = unsavedNotes();
    releaseUnsaved("/n/other.md");
    expect(unsavedNotes()).toBe(list);
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
    releaseUnsaved("/n/a.md");
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
