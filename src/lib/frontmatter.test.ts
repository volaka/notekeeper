import { describe, expect, it } from "vitest";
import { parseNote, serializeNote } from "./frontmatter";

describe("parseNote", () => {
  it("splits frontmatter and body", () => {
    const n = parseNote("---\nlabels:\n  - work/api\npinned: true\n---\n\n# Title\n");
    expect(n.frontmatter).toEqual({ labels: ["work/api"], pinned: true });
    expect(n.body).toBe("# Title\n");
  });

  it("accepts a file with no blank line after the frontmatter", () => {
    expect(parseNote("---\npinned: true\n---\nbody").body).toBe("body");
  });

  it("handles Windows line endings", () => {
    const n = parseNote("---\r\npinned: true\r\n---\r\n\r\nbody");
    expect(n.frontmatter).toEqual({ pinned: true });
    expect(n.body).toBe("body");
  });

  it("keeps a note without frontmatter as it is", () => {
    expect(parseNote("just text\n---\nnot frontmatter\n---\n")).toEqual({ frontmatter: {}, body: "just text\n---\nnot frontmatter\n---\n" });
  });

  it("keeps the whole file as body when the YAML is invalid", () => {
    const text = "---\nlabels: [unclosed\n---\n\nbody";
    expect(parseNote(text)).toEqual({ frontmatter: {}, body: text });
  });
});

describe("serializeNote", () => {
  it("writes nothing extra when there is no frontmatter", () => {
    expect(serializeNote({ frontmatter: {}, body: "body\n" })).toBe("body\n");
  });

  it("does not grow the gap after the frontmatter on repeated saves", () => {
    let text = "---\nlabels:\n  - a\n---\n\nbody\n";
    for (let i = 0; i < 5; i++) text = serializeNote(parseNote(text));
    expect(text).toBe("---\nlabels:\n  - a\n---\n\nbody\n");
  });

  it("keeps blank lines that belong to the body", () => {
    const text = "---\npinned: true\n---\n\n\nbody after a blank line\n";
    expect(serializeNote(parseNote(text))).toBe(text);
  });

  it("round-trips a note whose body is empty", () => {
    const text = serializeNote({ frontmatter: { pinned: true }, body: "" });
    expect(parseNote(text)).toEqual({ frontmatter: { pinned: true }, body: "" });
  });
});
