import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { linkLabel } from "./links";

// A link whose text is its own address (just pasted or typed) is shortened to its label
// as soon as the cursor moves away from it.
export const ShortLinks = Extension.create({
  name: "shortLinks",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction(_trs, _old, state) {
          const { from: selFrom, to: selTo } = state.selection;
          const found: { from: number; to: number; label: string; marks: readonly import("@tiptap/pm/model").Mark[] }[] = [];
          state.doc.descendants((node, pos) => {
            if (!node.isText || !node.text) return;
            const mark = node.marks.find((m) => m.type.name === "link");
            const href = mark?.attrs.href as string | undefined;
            if (!href) return;
            const label = linkLabel(href);
            if (!label || label === node.text) return;
            let decoded = href;
            try {
              decoded = decodeURIComponent(href);
            } catch {
              /* keep as is */
            }
            if (node.text !== href && node.text !== decoded) return;
            const to = pos + node.nodeSize;
            if (selFrom <= to && selTo >= pos) return; // still typing/pasting here
            found.push({ from: pos, to, label, marks: node.marks });
          });
          if (found.length === 0) return null;
          const tr = state.tr;
          for (const f of found.reverse()) tr.replaceWith(f.from, f.to, state.schema.text(f.label, f.marks));
          return tr;
        },
      }),
    ];
  },
});
