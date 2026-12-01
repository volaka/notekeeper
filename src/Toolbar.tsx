import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";

type Item = {
  label: string;
  title: string;
  active?: boolean;
  run: () => void;
};

export default function Toolbar({ editor, onPickImage }: { editor: Editor; onPickImage: () => void }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
      table: e.isActive("table"),
    }),
  });

  const chain = () => editor.chain().focus();

  function toggleLink() {
    if (linkOpen) {
      setLinkOpen(false);
      return;
    }
    setLinkValue(editor.getAttributes("link").href ?? "");
    setLinkOpen(true);
  }

  function applyLink() {
    const raw = linkValue.trim();
    setLinkOpen(false);
    if (!raw) {
      chain().extendMarkRange("link").unsetLink().run();
      return;
    }
    const href = /^[a-z][a-z0-9+.-]*:/i.test(raw)
      ? raw
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)
        ? `mailto:${raw}`
        : `https://${raw}`;
    if (editor.state.selection.empty && !editor.isActive("link")) {
      // nothing selected: insert the address itself as a link
      chain().insertContent({ type: "text", text: raw, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      chain().extendMarkRange("link").setLink({ href }).run();
    }
  }

  const groups: Item[][] = [
    [
      { label: "H1", title: "Heading 1", active: s.h1, run: () => chain().toggleHeading({ level: 1 }).run() },
      { label: "H2", title: "Heading 2", active: s.h2, run: () => chain().toggleHeading({ level: 2 }).run() },
      { label: "H3", title: "Heading 3", active: s.h3, run: () => chain().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: "B", title: "Bold", active: s.bold, run: () => chain().toggleBold().run() },
      { label: "I", title: "Italic", active: s.italic, run: () => chain().toggleItalic().run() },
      { label: "S", title: "Strikethrough", active: s.strike, run: () => chain().toggleStrike().run() },
      { label: "</>", title: "Inline code", active: s.code, run: () => chain().toggleCode().run() },
    ],
    [
      { label: "•", title: "Bullet list", active: s.bullet, run: () => chain().toggleBulletList().run() },
      { label: "1.", title: "Numbered list", active: s.ordered, run: () => chain().toggleOrderedList().run() },
      { label: "☑", title: "Checklist", active: s.task, run: () => chain().toggleTaskList().run() },
      { label: "❝", title: "Quote", active: s.quote, run: () => chain().toggleBlockquote().run() },
      { label: "{ }", title: "Code block", active: s.codeBlock, run: () => chain().toggleCodeBlock().run() },
      { label: "―", title: "Divider", run: () => chain().setHorizontalRule().run() },
    ],
    [
      { label: "🔗", title: "Link", active: s.link || linkOpen, run: toggleLink },
      { label: "▦", title: "Insert table", run: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
      { label: "🖼", title: "Insert image", run: onPickImage },
    ],
  ];

  if (s.table) {
    groups.push([
      { label: "+Row", title: "Add row below", run: () => chain().addRowAfter().run() },
      { label: "+Col", title: "Add column right", run: () => chain().addColumnAfter().run() },
      { label: "−Row", title: "Delete row", run: () => chain().deleteRow().run() },
      { label: "−Col", title: "Delete column", run: () => chain().deleteColumn().run() },
      { label: "✕ Table", title: "Delete table", run: () => chain().deleteTable().run() },
    ]);
  }

  return (
    <>
      <div className="toolbar">
        {groups.map((g, i) => (
          <div className="toolbar-group" key={i}>
            {g.map((it) => (
              <button
                key={it.title}
                title={it.title}
                className={it.active ? "active" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={it.run}
              >
                {it.label}
              </button>
            ))}
          </div>
        ))}
      </div>
      {linkOpen && (
        <div className="linkrow">
          <input
            autoFocus
            value={linkValue}
            placeholder="https://… (empty removes the link)"
            onChange={(e) => setLinkValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyLink();
              if (e.key === "Escape") {
                setLinkOpen(false);
                editor.commands.focus();
              }
            }}
          />
          <button onClick={applyLink}>Apply</button>
        </div>
      )}
    </>
  );
}
