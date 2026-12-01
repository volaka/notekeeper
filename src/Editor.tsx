import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { openUrl } from "@tauri-apps/plugin-opener";
import Toolbar from "./Toolbar";
import TableControls from "./TableControls";
import { labelsOf, mtimeOf, writeNote, type Note } from "./lib/notes";
import { normalizeLabel } from "./lib/labels";
import { noteDirOf, saveImage } from "./lib/assets";
import { NoteImage, wrapLooseImages } from "./lib/NoteImage";
import { isNoteHref, noteLinks } from "./lib/links";
import { exportHtml } from "./lib/export";
import { noteBaseOf } from "./lib/assets";
import type { NoteNode } from "./lib/labels";

const SAVE_DELAY_MS = 800;
const POLL_MS = 2000;

type Props = {
  path: string;
  note: Note;
  allLabels: string[];
  notes: NoteNode[]; // all notes, for the "link to a note" suggestions
  // App calls this (through the ref) before renaming/moving/deleting, so no save lands on a stale path
  flushRef: MutableRefObject<(() => Promise<void>) | null>;
  // > 0 while the app itself is renaming/moving/deleting files: disk checks must not react to that
  busyRef: MutableRefObject<number>;
  onLabelsChanged: () => void;
  onExternalChange: () => void; // file changed on disk and there is nothing unsaved: reload it
  onGone: () => void; // file disappeared
  onOpenNoteLink: (href: string) => void; // ⌘-click on a link to another note
  onInfo: (message: string) => void;
  onError: (message: string) => void;
};

// Mounted with key={path}: one editor instance per open note.
export default function Editor(props: Props) {
  const { path, note, allLabels, flushRef, busyRef } = props;
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [labels, setLabels] = useState<string[]>(() => labelsOf(note.frontmatter));
  const [labelInput, setLabelInput] = useState("");
  const [conflict, setConflict] = useState(false);

  const cb = useRef(props);
  cb.current = props;

  const timer = useRef<number | null>(null);
  const dirty = useRef(false);
  const conflictRef = useRef(false);
  const saving = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const bodyRef = useRef(note.body); // latest markdown, kept so saving never needs the (maybe destroyed) editor
  const labelsRef = useRef(labels);
  const persistedLabels = useRef(JSON.stringify(labels));
  const knownMtime = useRef<number | null>(null); // mtime of the file as we last read/wrote it
  const fileInput = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  async function doSave() {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    // while the file changed under us, never overwrite it silently
    if (!dirty.current || conflictRef.current) return;
    dirty.current = false;
    saving.current = true;
    const frontmatter = { ...note.frontmatter };
    if (labelsRef.current.length > 0) frontmatter.labels = labelsRef.current;
    else delete frontmatter.labels;
    try {
      await writeNote(path, { frontmatter, body: bodyRef.current });
      knownMtime.current = await mtimeOf(path);
      setStatus(dirty.current ? "saving" : "saved");
      const now = JSON.stringify(labelsRef.current);
      if (now !== persistedLabels.current) {
        persistedLabels.current = now;
        cb.current.onLabelsChanged();
      }
    } catch (e) {
      console.error(e);
      dirty.current = true;
      setStatus("error");
    } finally {
      saving.current = false;
    }
  }
  // saves run one after another, so "flush" really means everything is on disk
  const save = () => (queue.current = queue.current.then(doSave));
  const saveRef = useRef(save);
  saveRef.current = save;

  function scheduleSave() {
    dirty.current = true;
    setStatus("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void saveRef.current(), SAVE_DELAY_MS);
  }

  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  function handleFiles(files: FileList | null | undefined): boolean {
    const images = Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return false;
    void (async () => {
      try {
        for (const f of images) {
          const src = await saveImage(path, f);
          editorRef.current?.chain().focus().setImage({ src, alt: "" }).run();
        }
      } catch (e) {
        cb.current.onError(`Could not add the image: ${e}`);
      }
    })();
    return true;
  }

  const extensions = useMemo(
    () => [
      StarterKit.configure({ link: { openOnClick: false } }),
      Markdown,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table,
      TableRow,
      TableHeader,
      TableCell,
      NoteImage(noteDirOf(path)),
    ],
    [path]
  );

  const editor = useEditor({
    extensions,
    content: note.body,
    contentType: "markdown",
    onCreate: ({ editor: e }) => {
      const fixed = wrapLooseImages(e.getJSON());
      if (fixed) e.commands.setContent(fixed, { emitUpdate: false });
    },
    onUpdate: ({ editor: e }) => {
      bodyRef.current = e.getMarkdown();
      scheduleSave();
    },
    editorProps: {
      handlePaste: (_view, event) => handleFiles(event.clipboardData?.files),
      handleDrop: (_view, event) => handleFiles((event as DragEvent).dataTransfer?.files),
      handleDOMEvents: {
        click: (_view, event) => {
          const a = (event.target as HTMLElement).closest("a");
          if (!a) return false;
          event.preventDefault(); // never navigate the app window
          const href = a.getAttribute("href");
          if (href && (event.metaKey || event.ctrlKey) && isNoteHref(href)) {
            cb.current.onOpenNoteLink(href);
          } else if (href && (event.metaKey || event.ctrlKey)) {
            openUrl(href).catch((e) => cb.current.onError(`Could not open the link: ${e}`));
          }
          return false;
        },
      },
    },
  });
  editorRef.current = editor;

  // ---- detect edits made outside the app ----
  async function checkDisk() {
    if (saving.current || busyRef.current > 0 || conflictRef.current) return;
    const m = await mtimeOf(path);
    if (saving.current || busyRef.current > 0) return; // the app started something while we were asking
    if (m === null) {
      cb.current.onGone();
      return;
    }
    if (knownMtime.current === null) {
      knownMtime.current = m;
      return;
    }
    if (m === knownMtime.current) return;
    if (dirty.current) {
      conflictRef.current = true;
      setConflict(true);
    } else {
      cb.current.onExternalChange();
    }
  }
  const checkRef = useRef(checkDisk);
  checkRef.current = checkDisk;

  useEffect(() => {
    let alive = true;
    mtimeOf(path).then((m) => {
      if (alive && knownMtime.current === null) knownMtime.current = m;
    });
    const id = window.setInterval(() => void checkRef.current(), POLL_MS);
    const onFocus = () => void checkRef.current();
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    const flush = () => saveRef.current();
    flushRef.current = flush;
    return () => {
      if (flushRef.current === flush) flushRef.current = null;
      void saveRef.current(); // switching notes or closing: save what is pending
    };
  }, []);

  function keepMine() {
    conflictRef.current = false;
    setConflict(false);
    void mtimeOf(path).then((m) => (knownMtime.current = m));
    void saveRef.current();
  }

  function useDisk() {
    dirty.current = false;
    conflictRef.current = false;
    if (timer.current) window.clearTimeout(timer.current);
    setConflict(false);
    cb.current.onExternalChange();
  }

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

  const words = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const text = e?.getText().trim() ?? "";
      return text ? text.split(/\s+/).length : 0;
    },
  });

  async function onExportHtml() {
    try {
      const out = await exportHtml(editor!, noteDirOf(path), noteBaseOf(path));
      if (out) cb.current.onInfo(`Exported to ${out}`);
    } catch (e) {
      cb.current.onError(`Could not export: ${e}`);
    }
  }

  if (!editor) return null;

  return (
    <div className="editor">
      <Toolbar
        editor={editor}
        onPickImage={() => fileInput.current?.click()}
        noteLinks={noteLinks(props.notes, noteDirOf(path))}
        onExportHtml={() => void onExportHtml()}
        onPrint={() => window.print()}
      />
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {conflict && (
        <div className="banner">
          <span>This note was changed outside Notekeeper while you were editing.</span>
          <button onClick={useDisk}>Load the version on disk</button>
          <button onClick={keepMine}>Keep mine</button>
        </div>
      )}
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
      <div className="editor-content" ref={scroller}>
        <EditorContent editor={editor} />
        <TableControls editor={editor} scroller={scroller} onError={(m) => cb.current.onError(m)} />
      </div>
      <div className={"status " + status}>
        {words} {words === 1 ? "word" : "words"} · {status === "saved" ? "Saved" : status === "saving" ? "Saving…" : "Save failed"}
      </div>
    </div>
  );
}
