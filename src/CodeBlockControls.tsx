import { useEffect, useState, type RefObject } from "react";
import type { Editor } from "@tiptap/react";
import { LANGUAGES } from "./lib/codeBlock";

// Language picker and "copy" button shown at the top-right of the code block holding the cursor.
export default function CodeBlockControls({
  editor,
  scroller,
  onInfo,
}: {
  editor: Editor;
  scroller: RefObject<HTMLDivElement | null>;
  onInfo?: (msg: string) => void;
}) {
  const [, redraw] = useState(0);

  useEffect(() => {
    const bump = () => redraw((n) => n + 1);
    editor.on("selectionUpdate", bump);
    editor.on("update", bump);
    window.addEventListener("resize", bump);
    return () => {
      editor.off("selectionUpdate", bump);
      editor.off("update", bump);
      window.removeEventListener("resize", bump);
    };
  }, [editor]);

  const box = scroller.current;
  if (!box || !editor.isEditable || !editor.isActive("codeBlock")) return null;
  const { $from } = editor.state.selection;
  let pre: HTMLElement | null = null;
  try {
    pre = editor.view.nodeDOM($from.before($from.depth)) as HTMLElement | null;
  } catch {
    return null;
  }
  if (!pre || !pre.isConnected || pre.tagName !== "PRE") return null;

  const r = pre.getBoundingClientRect();
  const c = box.getBoundingClientRect();
  const top = r.top - c.top + box.scrollTop + 6;
  const right = Math.max(0, c.right - r.right) + 8;
  const language: string = editor.getAttributes("codeBlock").language ?? "";
  const known = LANGUAGES.some((l) => l.value === language);

  async function copy() {
    try {
      await navigator.clipboard.writeText($from.parent.textContent);
      onInfo?.("Code copied.");
    } catch {
      onInfo?.("Could not copy the code.");
    }
  }

  return (
    <div className="cb-controls" style={{ top, right }} contentEditable={false}>
      <select
        className="cb-lang"
        title="Code language"
        value={language}
        onChange={(e) => editor.chain().focus().updateAttributes("codeBlock", { language: e.target.value || null }).run()}
      >
        <option value="">plain</option>
        {!known && language && <option value={language}>{language}</option>}
        {LANGUAGES.map((l) => (
          <option key={l.value} value={l.value}>{l.label}</option>
        ))}
      </select>
      <button className="cb-copy" title="Copy code" onMouseDown={(e) => e.preventDefault()} onClick={copy}>
        Copy
      </button>
    </div>
  );
}
