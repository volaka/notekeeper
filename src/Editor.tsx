import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import Toolbar from "./Toolbar";
import { writeNote, type Note } from "./lib/notes";

const SAVE_DELAY_MS = 800;

// Mounted with key={path}: one editor instance per open note.
export default function Editor({ path, note }: { path: string; note: Note }) {
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const timer = useRef<number | null>(null);
  const dirty = useRef(false);

  const editor = useEditor({
    extensions: [StarterKit, Markdown],
    content: note.body,
    contentType: "markdown",
    onUpdate: () => {
      dirty.current = true;
      setStatus("saving");
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(save, SAVE_DELAY_MS);
    },
  });

  async function save() {
    if (!editor || !dirty.current) return;
    dirty.current = false;
    try {
      await writeNote(path, { frontmatter: note.frontmatter, body: editor.getMarkdown() });
      setStatus(dirty.current ? "saving" : "saved");
    } catch (e) {
      console.error(e);
      dirty.current = true;
      setStatus("error");
    }
  }

  // Save pending changes right away when switching notes or closing.
  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      if (dirty.current && editor && !editor.isDestroyed) {
        void writeNote(path, { frontmatter: note.frontmatter, body: editor.getMarkdown() });
      }
    };
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="editor">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} className="editor-content" />
      <div className={"status " + status}>
        {status === "saved" ? "Saved" : status === "saving" ? "Saving…" : "Save failed"}
      </div>
    </div>
  );
}
