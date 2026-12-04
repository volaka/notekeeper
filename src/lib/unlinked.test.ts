import { describe, expect, it } from "vitest";
import { findUnlinkedMentions, linkMentions, linksTo, maskNonProse, noteLinkMarkdown } from "./unlinked";

const find = (body: string, title: string) => findUnlinkedMentions(body, title).map((m) => m.text);

describe("findUnlinkedMentions", () => {
  it("matches whole words case-insensitively", () => {
    expect(find("See my project plan today. Project Plan again.", "Project plan")).toEqual(["project plan", "Project Plan"]);
  });
  it("ignores partial words", () => {
    expect(find("planning plans replan", "plan")).toEqual([]);
    expect(find("a plan, (plan) plan.", "plan")).toEqual(["plan", "plan", "plan"]);
  });
  it("ignores short titles", () => {
    expect(find("a to do ab", "ab")).toEqual([]);
    expect(find("the cat", "cat")).toEqual(["cat"]);
  });
  it("escapes regex characters in titles", () => {
    expect(find("a.b and axb and a.b.", "a.b")).toEqual(["a.b", "a.b"]);
    expect(find("what (now)? what (now)?", "(now)?")).toEqual(["(now)?", "(now)?"]);
    expect(find("x [1] y", "[1]")).toEqual(["[1]"]);
    expect(find("C++ and c++ and C", "C++")).toEqual(["C++", "c++"]);
    expect(find("cost $50 or $50.", "$50")).toEqual(["$50", "$50"]);
  });
  it("skips existing links, images, urls and code", () => {
    const body = [
      "[Meeting notes](Meeting%20notes.md) and meeting notes here",
      "![meeting notes](a.png)",
      "[see](https://x.com/meeting notes)",
      "https://x.com/meeting-notes",
      "`meeting notes` inline",
      "```",
      "meeting notes",
      "```",
      "<https://meeting.notes/x>",
      "last meeting notes",
    ].join("\n");
    const hits = findUnlinkedMentions(body, "meeting notes");
    expect(hits.map((h) => h.start)).toEqual([body.indexOf("and meeting notes") + 4, body.lastIndexOf("meeting notes")]);
  });
  it("finds multiple occurrences with correct offsets", () => {
    expect(findUnlinkedMentions("foo bar foo\nfoo", "foo").map((m) => m.start)).toEqual([0, 8, 12]);
  });
  it("does not match across line breaks", () => {
    expect(find("meeting\nnotes", "meeting notes")).toEqual([]);
    expect(find("meeting   notes", "meeting notes")).toEqual(["meeting   notes"]);
  });
  it("gives a snippet", () => {
    const m = findUnlinkedMentions("x".repeat(100) + " target " + "y".repeat(100), "target")[0];
    expect(m.before.startsWith("…")).toBe(true);
    expect(m.after.endsWith("…")).toBe(true);
  });
  it("supports non-ascii titles", () => {
    expect(find("über Äpfel und äpfel", "äpfel")).toEqual(["Äpfel", "äpfel"]);
  });
});

describe("maskNonProse", () => {
  it("keeps length and newlines", () => {
    const t = "a `b` [c](d)\n```\nx\n```\nz";
    const m = maskNonProse(t);
    expect(m.length).toBe(t.length);
    expect(m.split("\n").length).toBe(t.split("\n").length);
    expect(m).not.toContain("x");
  });
});

describe("linkMentions", () => {
  const target = "/n/Work/My note.md";
  it("writes the same link format as the @ picker", () => {
    expect(noteLinkMarkdown("My note", "/n", target)).toBe("[My note](Work/My%20note.md)");
    expect(noteLinkMarkdown("my note", "/n/Work", target)).toBe("[my note](My%20note.md)");
    expect(noteLinkMarkdown("my note", "/n/Other", target)).toBe("[my note](../Work/My%20note.md)");
  });
  it("links one occurrence only", () => {
    const body = "my note and my note";
    const ms = findUnlinkedMentions(body, "My note");
    expect(linkMentions(body, [ms[1]], "/n", target)).toBe("my note and [my note](Work/My%20note.md)");
  });
  it("links all, from the end so offsets hold", () => {
    const body = "My note, My note.";
    const ms = findUnlinkedMentions(body, "My note");
    expect(linkMentions(body, ms, "/n", target)).toBe("[My note](Work/My%20note.md), [My note](Work/My%20note.md).");
  });
  it("refuses when the text changed", () => {
    const ms = findUnlinkedMentions("My note", "My note");
    expect(linkMentions("Xy note", ms, "/n", target)).toBeNull();
  });
  it("the result links to the target and has no unlinked mention left", () => {
    const body = "see my note here";
    const out = linkMentions(body, findUnlinkedMentions(body, "My note"), "/n", target)!;
    expect(findUnlinkedMentions(out, "My note")).toEqual([]);
    expect(linksTo(out, "/n", "/n", target)).toBe(true);
  });
  it("escapes brackets in link text", () => {
    expect(noteLinkMarkdown("a[1]", "/n", "/n/a[1].md")).toBe("[a\\[1\\]](a%5B1%5D.md)");
  });
});
