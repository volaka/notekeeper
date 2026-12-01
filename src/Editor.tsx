import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import Toolbar from "./Toolbar";
import { labelsOf, writeNote, type Note } from "./lib/notes";
import { normalizeLabel } from "./lib/labels";

const SAVE_DELAY_MS = 800;

type Props = {
  path: string;
  note: Note;
  allLabels: string[];
  // App calls this (through the ref) before renaming/moving/deleting, so no save lands on a stale path
  flushRef: MutableRefObject<(() => Promise<void>) | null>;
  onLabelsChanged: () => void;
};

// Mounted with key={path}: one editor instance per open note.
export default function Editor({ path, note, allLabels, flushRef, onLabelsChanged }: Props) {
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [labels, setLabels] = useState<string[]>(() => labelsOf(note.frontmatter));
  const [labelInput, setLabelInput] = useState("");

  const timer = useRef<number | null>(null);
  const dirty = useRef(false);
  const bodyRef = useRef(note.body); // latest markdown, kept so saving never needs the (maybe destroyed) editor
  const labelsRef = useRef(labels);
  const persistedLabels = useRef(JSON.stringify(labels));

  async function save() {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current) return;
    dirty.current = false;
    const frontmatter = { ...note.frontmatter };
    if (labelsRef.current.length > 0) frontmatter.labels = labelsRef.current;
    else delete frontmatter.labels;
    try {
      await writeNote(path, { frontmatter, body: bodyRef.current });
      setStatus(dirty.current ? "saving" : "saved");
      const now = JSON.stringify(labelsRef.current);
      if (now !== persistedLabels.current) {
        persistedLabels.current = now;
        onLabelsChanged();
      }
    } catch (e) {
      console.error(e);
      dirty.current = true;
      setStatus("error");
    }
  }
  const saveRef = useRef(save);
  saveRef.current = save;

  function scheduleSave() {
    dirty.current = true;
    setStatus("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void saveRef.current(), SAVE_DELAY_MS);
  }

  const editor = useEditor({
    extensions: [StarterKit, Markdown],
    content: note.body,
    contentType: "markdown",
    onUpdate: ({ editor: e }) => {
      bodyRef.current = e.getMarkdown();
      scheduleSave();
    },
  });

  useEffect(() => {
    const flush = () => saveRef.current();
    flushRef.current = flush;
    return () => {
      if (flushRef.current === flush) flushRef.current = null;
      void saveRef.current(); // switching notes or closing: save what is pending
    };
  }, []);

  function addLabel() {
    const l = normalizeLabel(labelInput);
    setLabelInput("");
    if (!l || labelsRef.current.includes(l)) return;
    labelsRef.current = [...labelsRef.current, l];
    setLabels(labelsRef.current);
    scheduleSave();
  }

  function removeLabel(l: string) {
    labelsRef.current = labelsRef.current.filter((x) => x !== l);
    setLabels(labelsRef.current);
    scheduleSave();
  }

  if (!editor) return null;

  return (
    <div className="editor">
      <Toolbar editor={editor} />
      <div className="labelbar">
        {labels.map((l) => (
          <span className="chip" key={l}>
            # {l}
            <button onClick={() => removeLabel(l)} title="Remove label">×</button>
          </span>
        ))}
        <input
          list="all-labels"
          value={labelInput}
          placeholder="Add label (use / for sub-labels)"
          onChange={(e) => setLabelInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addLabel()}
        />
        <datalist id="all-labels">
          {allLabels.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </div>
      <EditorContent editor={editor} className="editor-content" />
      <div className={"status " + status}>
        {status === "saved" ? "Saved" : status === "saving" ? "Saving…" : "Save failed"}
      </div>
    </div>
  );
}
