import Image from "@tiptap/extension-image";
import { resolveImageSrc } from "./assets";

// Image node whose relative src (stored in the markdown) is resolved against the note's folder for display.
export const NoteImage = (noteDir: string) =>
  // inline: markdown tables can hold inline images but would silently drop block ones
  Image.configure({ inline: true }).extend({
    addNodeView() {
      return ({ node }) => {
        const img = document.createElement("img");
        img.alt = node.attrs.alt ?? "";
        resolveImageSrc(noteDir, node.attrs.src)
          .then((url) => (img.src = url))
          .catch(() => img.classList.add("broken"));
        return { dom: img };
      };
    },
  });

type PMJson = { type?: string; content?: PMJson[]; [k: string]: unknown };

// The markdown parser can hand back a lone `![](x)` line as a bare image directly under the document
// (or a list item). Our image is inline, so that makes the document invalid and table commands throw.
// Wrap such images in a paragraph; returns null when nothing needed fixing.
export function wrapLooseImages(doc: PMJson): PMJson | null {
  let changed = false;
  const fix = (node: PMJson): PMJson => {
    if (!node.content) return node;
    const inlineHost = node.type === "paragraph" || node.type === "heading";
    const content = node.content.map((child) => {
      if (child.type === "image" && !inlineHost) {
        changed = true;
        return { type: "paragraph", content: [child] };
      }
      return fix(child);
    });
    return { ...node, content };
  };
  const fixed = fix(doc);
  return changed ? fixed : null;
}
