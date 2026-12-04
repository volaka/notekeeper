import { Extension } from "@tiptap/core";
import { Plugin, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { findDates, formatNoteDate } from "./dates";

// Shows YYYY-MM-DD dates in a readable form. Display only: the note keeps the text as written.
// The date under the cursor is shown as written, so it can be edited. Code and links are left alone.
// Clicking a date calls onPick (the editor opens a date picker).
export type ClickedDate = { from: number; to: number; text: string; date: Date; anchor: DOMRect };

export const PrettyDates = Extension.create<{ onPick: ((clicked: ClickedDate) => void) | null }>({
  name: "prettyDates",
  addOptions: () => ({ onPick: null }),
  addProseMirrorPlugins() {
    const editor = this.editor;
    const options = this.options;
    const decorate = (state: EditorState) => {
      const editing = editor.isEditable && editor.isFocused;
      const { from: selFrom, to: selTo } = state.selection;
      const out: Decoration[] = [];
      state.doc.descendants((node, pos, parent) => {
        if (!node.isText || !node.text || parent?.type.spec.code) return;
        if (node.marks.some((m) => m.type.name === "link" || m.type.name === "code")) return;
        for (const f of findDates(node.text)) {
          const from = pos + f.from;
          const to = pos + f.to;
          if (editing && selFrom <= to && selTo >= from) continue;
          const label = formatNoteDate(f.date);
          const text = node.text.slice(f.from, f.to);
          const chip = () => {
            const el = document.createElement("time");
            el.className = "note-date";
            el.textContent = label;
            el.title = text;
            el.addEventListener("mousedown", (e) => {
              if (!editor.isEditable) return;
              e.preventDefault();
              // positions are read now: the text before the date may have changed since the chip was drawn
              const start = editor.view.posAtDOM(el, 0);
              options.onPick?.({ from: start, to: start + text.length, text, date: f.date, anchor: el.getBoundingClientRect() });
            });
            return el;
          };
          out.push(Decoration.widget(from, chip, { side: 1, key: `date:${text}`, marks: node.marks }));
          out.push(Decoration.inline(from, to, { class: "note-date-source" }));
        }
      });
      return DecorationSet.create(state.doc, out);
    };
    return [new Plugin({ props: { decorations: decorate } })];
  },
});
