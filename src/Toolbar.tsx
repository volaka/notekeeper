import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";

type Item = {
  label: string;
  title: string;
  active?: boolean;
  run: () => void;
};

export default function Toolbar({ editor }: { editor: Editor }) {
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
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
    }),
  });

  const chain = () => editor.chain().focus();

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
      { label: "❝", title: "Quote", active: s.quote, run: () => chain().toggleBlockquote().run() },
      { label: "{ }", title: "Code block", active: s.codeBlock, run: () => chain().toggleCodeBlock().run() },
      { label: "―", title: "Divider", run: () => chain().setHorizontalRule().run() },
    ],
  ];

  return (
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
  );
}
