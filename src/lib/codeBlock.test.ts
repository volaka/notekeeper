import { describe, expect, it } from "vitest";
import { MarkdownManager } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { HighlightedCodeBlock } from "./codeBlock";

const md = new MarkdownManager({ extensions: [StarterKit.configure({ codeBlock: false }), HighlightedCodeBlock] });

describe("code block language round trip", () => {
  for (const lang of ["ts", "python", "js", "c++"]) {
    it(`keeps ${lang}`, () => {
      const src = `\`\`\`${lang}\nconst a = 1;\n\`\`\``;
      const json = md.parse(src);
      expect(json.content?.[0].type).toBe("codeBlock");
      expect(json.content?.[0].attrs?.language).toBe(lang);
      expect(md.serialize(json).trim()).toBe(src);
    });
  }

  it("keeps a block without a language plain", () => {
    const src = "```\nhello\n```";
    const json = md.parse(src);
    expect(json.content?.[0].attrs?.language ?? null).toBeNull();
    expect(md.serialize(json).trim()).toBe(src);
  });
});
