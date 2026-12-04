import { useEffect, useMemo } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { PrettyDates } from "./lib/PrettyDates";
import { NoteImage } from "./lib/NoteImage";

export type PreviewData = { kind: "note" | "web"; title: string; fullPath: string; dir: string; markdown: string | null; missing: boolean };

// Read-only rendering of the note's markdown (same extensions as the editor).
function RenderedMarkdown({ markdown, dir }: { markdown: string; dir: string }) {
  const extensions = useMemo(
    () => [
      StarterKit.configure({ link: { openOnClick: false } }),
      Markdown,
      TaskList,
      TaskItem,
      Table,
      TableRow,
      TableHeader,
      TableCell,
      NoteImage(dir),
      PrettyDates,
    ],
    [dir]
  );
  const editor = useEditor({
    extensions,
    content: markdown,
    contentType: "markdown",
    editable: false,
    editorProps: { handleDOMEvents: { click: (_v, e) => ((e.target as HTMLElement).closest("a") ? (e.preventDefault(), true) : false) } },
  });
  return editor ? <EditorContent editor={editor} /> : null;
}

// Small card shown when a note link is clicked: a short preview and the full path.
export default function NotePreview({
  data,
  x,
  y,
  onOpen,
  onClose,
}: {
  data: PreviewData;
  x: number;
  y: number;
  onOpen: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      // a click on a note link is handled by the editor (second click opens the note)
      if (!t.closest(".preview") && !t.closest(".tiptap a")) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const left = Math.max(8, Math.min(x, window.innerWidth - 380));
  const flip = y + 260 > window.innerHeight;
  return (
    <div className="preview" style={{ left, ...(flip ? { bottom: window.innerHeight - y + 28 } : { top: y + 6 }) }}>
      <div className="preview-head">
        <span className="preview-title">{data.title}</span>
        {!data.missing && (
          <button className="preview-open" title={data.kind === "web" ? "Open in browser" : "Open note"} onClick={onOpen}>
            ↗
          </button>
        )}
      </div>
      <div className="preview-path" title={data.fullPath}>{data.fullPath}</div>
      <div className="preview-body">
        {data.kind === "web" ? (
          <span className="preview-hint">Opens in your browser</span>
        ) : data.missing ? (
          "This note does not exist."
        ) : data.markdown === null ? (
          "Loading…"
        ) : data.markdown.trim() === "" ? (
          "(empty note)"
        ) : (
          <RenderedMarkdown key={data.fullPath} markdown={data.markdown} dir={data.dir} />
        )}
      </div>
    </div>
  );
}
