import { describe, expect, it } from "vitest";
import { editorWouldRewrite } from "./markdown";

describe("editorWouldRewrite", () => {
  it("flags raw HTML, comments, footnotes, reference links and <autolinks>", () => {
    expect(editorWouldRewrite("press <kbd>Ctrl</kbd>")).toBe(true);
    expect(editorWouldRewrite("<!-- todo -->\ntext")).toBe(true);
    expect(editorWouldRewrite("text[^1]\n\n[^1]: note")).toBe(true);
    expect(editorWouldRewrite("see [x][ref]\n\n[ref]: https://example.com")).toBe(true);
    expect(editorWouldRewrite("<https://example.com>")).toBe(true);
  });

  it("leaves ordinary markdown alone", () => {
    expect(editorWouldRewrite("# Title\n\n**bold**, *em*, a [link](https://example.com) and ![img](a.png)\n\n- [ ] task\n\n> quote")).toBe(false);
    expect(editorWouldRewrite("2 < 3 and 5 > 4, a_b_c")).toBe(false);
  });

  it("ignores HTML inside code", () => {
    expect(editorWouldRewrite("use `<div>` here")).toBe(false);
    expect(editorWouldRewrite("```html\n<div>x</div>\n<!-- c -->\n```\n")).toBe(false);
    expect(editorWouldRewrite("~~~\n[^1]: not a footnote\n~~~")).toBe(false);
  });
});
