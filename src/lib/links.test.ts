import { describe, expect, it } from "vitest";
import { noteLinkTargets, relativeLink, resolveNoteHref, rewriteNoteLinks } from "./links";

const root = "/n";

describe("relativeLink / resolveNoteHref", () => {
  it("builds URL-encoded relative links", () => {
    expect(relativeLink("/n", "/n/My note.md")).toBe("My%20note.md");
    expect(relativeLink("/n/Sub", "/n/B.md")).toBe("../B.md");
    expect(relativeLink("/n/A", "/n/B/C.md")).toBe("../B/C.md");
  });

  it("resolves them back, and refuses to leave the notes folder", () => {
    expect(resolveNoteHref("/n/Sub", "../B.md", root)).toBe("/n/B.md");
    expect(resolveNoteHref("/n", "My%20note.md", root)).toBe("/n/My note.md");
    expect(resolveNoteHref("/n", "../../x.md", root)).toBeNull();
  });
});

describe("rewriteNoteLinks", () => {
  it("follows a moved note", () => {
    const moves = new Map([["/n/B.md", "/n/Sub/B.md"]]);
    expect(rewriteNoteLinks("see [B](B.md)", "/n", "/n", root, moves)).toBe("see [B](Sub/B.md)");
  });

  it("renames the link text only when it was the note name", () => {
    const moves = new Map([["/n/B.md", "/n/My C.md"]]);
    const out = rewriteNoteLinks("[B](B.md) and [look here](B.md)", "/n", "/n", root, moves);
    expect(out).toBe("[My C](My%20C.md) and [look here](My%20C.md)");
  });

  it("fixes the relative links inside a note that moved", () => {
    const moves = new Map([["/n/A.md", "/n/Sub/A.md"]]);
    expect(rewriteNoteLinks("[B](B.md)", "/n", "/n/Sub", root, moves)).toBe("[B](../B.md)");
  });

  it("leaves images, web links, other files and code blocks alone", () => {
    const moves = new Map([["/n/B.md", "/n/C.md"]]);
    const text = "![i](B.md)\n[w](https://x.com/B.md)\n[o](other.md)\n```\n[B](B.md)\n```";
    expect(rewriteNoteLinks(text, "/n", "/n", root, moves)).toBe(text);
  });

  it("keeps a link title", () => {
    const moves = new Map([["/n/B.md", "/n/C.md"]]);
    expect(rewriteNoteLinks('[x](B.md "tip")', "/n", "/n", root, moves)).toBe('[x](C.md "tip")');
  });
});

describe("noteLinkTargets", () => {
  it("lists the notes a text links to, not images, web links or code", () => {
    const text = "[a](B.md) ![i](C.md) [w](https://x.com/D.md)\n```\n[f](E.md)\n```\n[again](B.md) [up](../Z.md)";
    expect(noteLinkTargets(text, "/n/Sub", root).sort()).toEqual(["/n/Sub/B.md", "/n/Z.md"]);
  });
});
