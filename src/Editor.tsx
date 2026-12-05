import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ask } from "@tauri-apps/plugin-dialog";
import Toolbar from "./Toolbar";
import { WidthIcon } from "./Icons";
import Outline from "./Outline";
import TableControls from "./TableControls";
import CodeBlockControls from "./CodeBlockControls";
import { HighlightedCodeBlock } from "./lib/codeBlock";
import { snapshotBeforeSave } from "./lib/historyStore";
import { labelsOf, mtimeOf, readNote, writeNote, type Note } from "./lib/notes";
import { normalizeLabel } from "./lib/labels";
import { displayName, isLabelId, type Registry } from "./lib/labelRegistry";
import { noteDirOf } from "./lib/assets";
import { isImageFile, nameForFile } from "./lib/pasteFiles";
import { PrettyDates, type ClickedDate } from "./lib/PrettyDates";
import DatePicker from "./DatePicker";
import { toIso } from "./lib/dates";
import { NoteImage, wrapLooseImages } from "./lib/NoteImage";
import { isNoteHref, isWebHref, relabelLinks, noteLinks, noteNameOfHref, relativeLink, resolveNoteHref } from "./lib/links";
import { exportHtml } from "./lib/export";
import { editorWouldRewrite } from "./lib/markdown";
import { chipStyle, type LabelColors } from "./lib/labelColors";
import { findBacklinks } from "./lib/backlinks";
import { findUnlinkedNotes, linkInNote, type UnlinkedNote } from "./lib/unlinkedFs";
import { onCommand } from "./lib/commands";
import { fuzzyFilter } from "./lib/fuzzy";
import { ShortLinks, linkTitleProblems } from "./lib/ShortLinks";
import { NoteMention, type MentionState } from "./lib/NoteMention";
import NotePreview, { type PreviewData } from "./NotePreview";
import NotePicker, { type PickerItem } from "./NotePicker";
import { noteBaseOf } from "./lib/assets";
import { exists } from "@tauri-apps/plugin-fs";
import FindBar from "./FindBar";
import { FindReplace, setHighlights, scrollToCurrent } from "./lib/FindReplace";
import { onHighlightRequest, takeHighlight } from "./lib/searchHighlight";
import AttachmentViewer from "./AttachmentViewer";
import { isAttachmentHref, isPdfHref } from "./lib/attachmentNames";
import { deleteAttachment, saveAttachment } from "./lib/attachments";
import type { NoteNode } from "./lib/labels";
import { diskState, EXTERNAL_CHANGE_EVENT } from "./lib/externalChanges";
import { holdUnsaved, releaseUnsaved } from "./lib/unsaved";

const POLL_MS = 2000;

let rememberBacklinksOpen = false; // the panel stays open/closed while you move between notes

type Props = {
  path: string;
  note: Note;
  allLabels: string[];
  registry: Registry;
  labelIds: (names: string[]) => Promise<Map<string, string>>;
  rootPath: string;
  notes: NoteNode[]; // all notes, for the "link to a note" suggestions
  // App calls this (through the ref) before renaming/moving/deleting, so no save lands on a stale path
  flushRef: MutableRefObject<(() => Promise<void>) | null>;
  // > 0 while the app itself is renaming/moving/deleting files: disk checks must not react to that
  busyRef: MutableRefObject<number>;
  onLabelsChanged: () => void;
  onExternalChange: () => void; // file changed on disk and there is nothing unsaved: reload it
  onGone: () => void; // file disappeared
  autosaveMs: number;
  locked: boolean; // read-only while the app renames, moves or deletes files
  onOpenPath: (path: string) => void; // open another note (backlinks)
  labelColors: LabelColors;
  onLabelMenu: (label: string, x: number, y: number) => void;
  spellcheck: boolean;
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
  const [gone, setGone] = useState(false); // the conflict is that the file was deleted
  // raw markdown view: the textarea edits the same text that is saved
  const [backlinks, setBacklinks] = useState<NoteNode[]>([]);
  const [unlinked, setUnlinked] = useState<UnlinkedNote[]>([]);
  const [backlinksTick, setBacklinksTick] = useState(0); // bumped after linking a mention: look again
  const [backlinksOpen, setBacklinksOpen] = useState(rememberBacklinksOpen);
  // a note with HTML, footnotes or reference links opens as raw markdown: the formatted editor would rewrite it
  const [source, setSource] = useState(() => editorWouldRewrite(note.body));
  const [sourceText, setSourceText] = useState(note.body);
  const sourceWarning = useMemo(() => source && editorWouldRewrite(sourceText), [source, sourceText]);
  // "@" note search
  const [mention, setMention] = useState<MentionState | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const mentionRef = useRef<{ state: MentionState | null; items: PickerItem[]; index: number }>({ state: null, items: [], index: 0 });
  const dismissedAt = useRef(-1);
  // click on a note link: preview card (second click or ↗ opens the note)
  const [linkPop, setLinkPop] = useState<{ key: number; href: string; abs: string | null; x: number; y: number } | null>(null);
  const linkPopRef = useRef(linkPop);
  linkPopRef.current = linkPop;
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [find, setFindOpen] = useState<{ initial: string; tick: number } | null>(null); // find & replace bar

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
  const attachInput = useRef<HTMLInputElement>(null);
  const [pickedDate, setPickedDate] = useState<ClickedDate | null>(null); // date picker open on this date
  const [viewing, setViewing] = useState<string | null>(null); // PDF open in the preview
  const seenAttachments = useRef(new Set<string>()); // links this note has had since it was opened
  const [removed, setRemoved] = useState<string[]>([]); // ...that are gone now: ask about their files
  const scroller = useRef<HTMLDivElement>(null);
  // full width: the text uses the whole editor instead of the width set in Settings (remembered across notes)
  const [fullWidth, setFullWidth] = useState(() => localStorage.getItem("notekeeper.fullWidth") === "1");
  const toggleFullWidth = () =>
    setFullWidth((f) => {
      localStorage.setItem("notekeeper.fullWidth", f ? "0" : "1");
      return !f;
    });

  function raiseConflict(isGone: boolean) {
    conflictRef.current = true;
    setConflict(true);
    setGone(isGone);
  }

  async function doSave() {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    // while the file changed under us, never overwrite it silently
    if (!dirty.current || conflictRef.current) return;
    // the file changed (or vanished) since we read it: don't overwrite, let the user decide
    if (knownMtime.current !== null) {
      const state = diskState(knownMtime.current, await mtimeOf(path));
      if (state !== "same") {
        raiseConflict(state === "gone");
        return;
      }
    }
    dirty.current = false;
    saving.current = true;
    // newly added (or hand-typed) names become IDs
    const names = labelsRef.current.filter((r) => !isLabelId(r));
    if (names.length > 0) {
      try {
        const ids = await cb.current.labelIds(names);
        labelsRef.current = [...new Set(labelsRef.current.map((r) => ids.get(r) ?? r))];
        setLabels(labelsRef.current);
      } catch (e) {
        cb.current.onError(e instanceof Error ? e.message : String(e)); // the note is still saved, with the names
      }
    }
    const frontmatter = { ...note.frontmatter };
    if (labelsRef.current.length > 0) frontmatter.labels = labelsRef.current;
    else delete frontmatter.labels;
    try {
      await snapshotBeforeSave(cb.current.rootPath, path);
      await writeNote(path, { frontmatter, body: bodyRef.current });
      knownMtime.current = await mtimeOf(path);
      setStatus(dirty.current ? "saving" : "saved");
      if (!dirty.current) releaseUnsaved(path);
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
    holdUnsaved(path, bodyRef.current);
    setStatus("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void saveRef.current(), cb.current.autosaveMs);
  }

  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  // a note link switches to that note, a web link opens in the browser
  function openLink(href: string) {
    if (isNoteHref(href)) cb.current.onOpenNoteLink(href);
    else openUrl(href).catch((e) => cb.current.onError(`Could not open the link: ${e}`));
  }

  // images are shown in the note; any other file becomes an attachment link
  function handleFiles(files: FileList | null | undefined, pasted = false, at?: number): boolean {
    const list = Array.from(files ?? []);
    if (list.length === 0) return false;
    void (async () => {
      let pos = at; // drop position; later files go after the earlier ones
      for (const f of list) {
        try {
          const named = new File([f], nameForFile(f, new Date(), pasted), { type: f.type });
          const { name, href } = await saveAttachment(path, named);
          const ed = editorRef.current;
          if (!ed) return;
          const content = isImageFile(f)
            ? { type: "image", attrs: { src: href, alt: "" } }
            : [{ type: "text", text: name, marks: [{ type: "link", attrs: { href } }] }, { type: "text", text: " " }];
          if (pos === undefined) ed.chain().focus().insertContent(content).run();
          else {
            const at = Math.min(pos, ed.state.doc.content.size);
            const before = ed.state.doc.content.size;
            ed.chain().focus().insertContentAt(at, content).run();
            pos = at + (ed.state.doc.content.size - before);
          }
        } catch (e) {
          cb.current.onError(`Could not add “${f.name || "pasted image"}”: ${e}`);
        }
      }
    })();
    return true;
  }

  const attachmentPath = (href: string) => resolveNoteHref(noteDirOf(path), href, cb.current.rootPath);

  async function openAttachment(href: string, inDefaultApp: boolean) {
    const abs = attachmentPath(href);
    if (!abs || !(await exists(abs))) return cb.current.onError("That attached file no longer exists.");
    if (!inDefaultApp && isPdfHref(href)) setViewing(abs);
    else await openInApp(abs);
  }

  async function openInApp(abs: string) {
    try {
      await invoke("open_attachment", { path: abs });
    } catch (e) {
      cb.current.onError(`Could not open the file: ${e}`);
    }
  }

  function attachmentsIn(e: NonNullable<typeof editorRef.current>) {
    const found = new Set<string>();
    e.state.doc.descendants((node) => {
      for (const m of node.marks) if (m.type.name === "link" && isAttachmentHref(m.attrs.href ?? "")) found.add(m.attrs.href);
    });
    return found;
  }

  function trackAttachments(e: NonNullable<typeof editorRef.current>) {
    const now = attachmentsIn(e);
    now.forEach((h) => seenAttachments.current.add(h));
    const gone = [...seenAttachments.current].filter((h) => !now.has(h));
    setRemoved((prev) => (prev.join("\n") === gone.join("\n") ? prev : gone));
  }

  function keepFile(href: string) {
    seenAttachments.current.delete(href);
    setRemoved((prev) => prev.filter((h) => h !== href));
  }

  async function deleteFile(href: string) {
    try {
      await saveRef.current(); // the notes on disk must be current before checking who still links to the file
      if (dirty.current || conflictRef.current) throw new Error("this note is not saved yet");
      const abs = attachmentPath(href);
      if (abs) {
        const others = cb.current.notes.map((n) => n.path).filter((p) => p !== path);
        if (!(await deleteAttachment(abs, href, [path, ...others]))) cb.current.onInfo("The file was kept: a note still links to it.");
      }
      keepFile(href);
    } catch (e) {
      cb.current.onError(`Could not delete the file: ${e instanceof Error ? e.message : e}`);
    }
  }

  const extensions = useMemo(
    () => [
      StarterKit.configure({ link: { openOnClick: false }, codeBlock: false }),
      HighlightedCodeBlock,
      Markdown,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table,
      TableRow,
      TableHeader,
      TableCell,
      NoteImage(noteDirOf(path)),
      ShortLinks,
      FindReplace,
      PrettyDates.configure({ onPick: setPickedDate }),
      NoteMention({
        onChange: (st) => {
          if (!st) dismissedAt.current = -1;
          else if (st.from === dismissedAt.current) st = null; // closed with Esc: stay closed until the "@" is gone
          if (!st && !mentionRef.current.state) return;
          setMention(st);
        },
        onKey: (e) => mentionKey(e),
      }),
    ],
    [path]
  );

  // markdown that loads into an invalid or untidy document: lone images get a paragraph, raw-address links get names
  function tidyLoaded(e: NonNullable<typeof editorRef.current>) {
    const json = e.getJSON();
    const wrapped = wrapLooseImages(json);
    const fixed = relabelLinks(wrapped ?? json) ?? wrapped;
    if (fixed) e.commands.setContent(fixed, { emitUpdate: false });
  }

  const editor = useEditor({
    extensions,
    content: note.body,
    contentType: "markdown",
    onCreate: ({ editor: e }) => {
      tidyLoaded(e);
      attachmentsIn(e).forEach((h) => seenAttachments.current.add(h));
    },
    onUpdate: ({ editor: e, transaction }) => {
      trackAttachments(e);
      // A click or cursor move can still change the document, when a plugin adds to it (the trailing paragraph,
      // a shortened link). That alone must not rewrite the file; it is saved along with the next real edit.
      if (!transaction.docChanged) {
        if (dirty.current) holdUnsaved(path, (bodyRef.current = e.getMarkdown())); // a save is already waiting: let it have the latest
        return;
      }
      bodyRef.current = e.getMarkdown();
      scheduleSave();
    },
    editorProps: {
      handlePaste: (_view, event) => {
        const cd = event.clipboardData;
        // a spreadsheet/page copy carries a rendered image too: keep the text paste then
        if (cd?.getData("text/plain").trim()) return false;
        return handleFiles(cd?.files, true);
      },
      handleDrop: (view, event) => {
        const dt = (event as DragEvent).dataTransfer;
        if (!dt?.files?.length) return false;
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        event.preventDefault();
        return handleFiles(dt.files, false, at);
      },
      handleDOMEvents: {
        click: (view, event) => {
          const a = (event.target as HTMLElement).closest("a");
          if (!a) return false;
          event.preventDefault(); // never navigate the app window
          const href = a.getAttribute("href");
          if (href && isAttachmentHref(href)) {
            void openAttachment(href, event.metaKey || event.ctrlKey);
            return false;
          }
          const isNote = !!href && isNoteHref(href);
          if (href && (isNote || isWebHref(href))) {
            if (event.metaKey || event.ctrlKey) return void openLink(href);
            const key = view.posAtDOM(a, 0);
            if (linkPopRef.current?.key === key) {
              // second click on the same link: go there
              setLinkPop(null);
              openLink(href);
              return false;
            }
            const r = a.getBoundingClientRect();
            const abs = isNote ? resolveNoteHref(noteDirOf(path), href, cb.current.rootPath) : null;
            setLinkPop({ key, href, abs, x: r.left, y: r.bottom });
          } else if (href && (event.metaKey || event.ctrlKey)) {
            openUrl(href).catch((e) => cb.current.onError(`Could not open the link: ${e}`));
          }
          return false;
        },
      },
    },
  });
  editorRef.current = editor;

  useLayoutEffect(() => {
    editor?.setEditable(!props.locked, false); // false: this is not an edit, nothing to save
  }, [editor, props.locked]);

  useEffect(() => {
    try {
      editor?.view.dom.setAttribute("spellcheck", String(props.spellcheck));
    } catch {
      // the editor is not mounted yet: applied on the next render
    }
  }, [editor, props.spellcheck]);

  // ---- detect edits made outside the app ----
  async function checkDisk() {
    if (saving.current || busyRef.current > 0 || conflictRef.current) return;
    const m = await mtimeOf(path);
    if (saving.current || busyRef.current > 0) return; // the app started something while we were asking
    if (m === null) {
      raiseConflict(true); // never recreated by autosave unless the user chooses to keep the note
      return;
    }
    if (knownMtime.current === null) {
      knownMtime.current = m;
      return;
    }
    if (m === knownMtime.current) return;
    if (dirty.current) {
      raiseConflict(false);
    } else {
      cb.current.onExternalChange();
    }
  }
  const checkRef = useRef(checkDisk);
  checkRef.current = checkDisk;

  useEffect(() => {
    linkTitleProblems.handler = (m) => cb.current.onError(m);
    return () => {
      linkTitleProblems.handler = null;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    mtimeOf(path).then((m) => {
      if (alive && knownMtime.current === null) knownMtime.current = m;
    });
    const id = window.setInterval(() => void checkRef.current(), POLL_MS);
    const onFocus = () => void checkRef.current();
    window.addEventListener("focus", onFocus);
    window.addEventListener(EXTERNAL_CHANGE_EVENT, onFocus); // the folder watcher saw a change
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(EXTERNAL_CHANGE_EVENT, onFocus);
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

  async function keepMine() {
    knownMtime.current = await mtimeOf(path); // null when the file was deleted: saving recreates it
    dirty.current = true; // also when nothing was edited but the user wants the deleted note back
    holdUnsaved(path, bodyRef.current);
    conflictRef.current = false;
    setConflict(false);
    setGone(false);
    void saveRef.current();
  }

  function useDisk() {
    dirty.current = false;
    releaseUnsaved(path); // the user chose to drop their version
    conflictRef.current = false;
    if (timer.current) window.clearTimeout(timer.current);
    setConflict(false);
    cb.current.onExternalChange();
  }

  function addLabel() {
    const l = normalizeLabel(labelInput);
    setLabelInput("");
    if (!l || labelsRef.current.some((r) => displayName(cb.current.registry, r) === l)) return;
    labelsRef.current = [...labelsRef.current, l];
    setLabels(labelsRef.current);
    scheduleSave();
  }

  function removeLabel(l: string) {
    labelsRef.current = labelsRef.current.filter((x) => x !== l);
    setLabels(labelsRef.current);
    scheduleSave();
  }

  useEffect(() => {
    if (!linkPop) return setPreview(null);
    if (isWebHref(linkPop.href)) {
      let host = linkPop.href;
      try {
        host = new URL(linkPop.href).hostname.replace(/^www\./, "");
      } catch {
        /* show the address */
      }
      return setPreview({ kind: "web", title: host, fullPath: linkPop.href, dir: "", markdown: null, missing: false });
    }
    const title = noteNameOfHref(linkPop.href);
    const fullPath = linkPop.abs ?? decodeURI(linkPop.href);
    const dir = linkPop.abs ? noteDirOf(linkPop.abs) : "";
    if (!linkPop.abs) return setPreview({ kind: "note", title, fullPath, dir, markdown: null, missing: true });
    setPreview({ kind: "note", title, fullPath, dir, markdown: null, missing: false });
    let alive = true;
    readNote(linkPop.abs)
      .then((n) => {
        if (!alive) return;
        const md = n.body.trim();
        setPreview({ kind: "note", title, fullPath, dir, markdown: md.length > 2500 ? md.slice(0, 2500) : md, missing: false });
      })
      .catch(() => alive && setPreview({ kind: "note", title, fullPath, dir, markdown: null, missing: true }));
    return () => {
      alive = false;
    };
  }, [linkPop?.key, linkPop?.href]);

  const pickerItems = useMemo<PickerItem[]>(() => {
    if (!mention) return [];
    const root = props.rootPath;
    const all = props.notes
      .filter((n) => n.path !== path)
      .sort((a, b) => b.mtime - a.mtime) // no query yet: most recently changed first
      .map((n) => {
        const rel = n.path.slice(root.length + 1).replace(/\.md$/i, "");
        const cut = rel.lastIndexOf("/");
        return { item: { path: n.path, name: n.name, folder: cut < 0 ? "" : rel.slice(0, cut) }, name: n.name, path: rel };
      });
    return fuzzyFilter(mention.query, all);
  }, [mention?.query, mention !== null, props.notes, path]);
  mentionRef.current = { state: mention, items: pickerItems, index: Math.min(mentionIndex, Math.max(0, pickerItems.length - 1)) };
  useEffect(() => setMentionIndex(0), [mention?.query]);

  function pickNote(it: PickerItem) {
    const st = mentionRef.current.state;
    const ed = editorRef.current; // (the extension was created before the editor existed)
    if (!st || !ed) return;
    const href = relativeLink(noteDirOf(path), it.path);
    ed.chain()
      .focus()
      .insertContentAt({ from: st.from, to: st.to }, [
        { type: "text", text: it.name, marks: [{ type: "link", attrs: { href } }] },
        { type: "text", text: " " }, // typing on must not extend the link
      ])
      .run();
    setMention(null);
  }

  function mentionKey(e: KeyboardEvent): boolean {
    const m = mentionRef.current;
    if (!m.state) return false;
    if (e.key === "Escape") {
      dismissedAt.current = m.state.from;
      setMention(null);
      return true;
    }
    if (m.items.length === 0) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const d = e.key === "ArrowDown" ? 1 : -1;
      setMentionIndex((m.index + d + m.items.length) % m.items.length);
      return true;
    }
    if (e.key === "Enter" || e.key === "Tab") {
      pickNote(m.items[m.index]);
      return true;
    }
    return false;
  }

  const words = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const text = e?.getText().trim() ?? "";
      return text ? text.split(/\s+/).length : 0;
    },
  });
  const shownWords = source ? (sourceText.trim() ? sourceText.trim().split(/\s+/).length : 0) : words;

  // notes that link here: looked up after a short delay (a note we just left may still be saving)
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      findBacklinks(props.rootPath, props.notes, path)
        .then((list) => alive && setBacklinks(list))
        .catch(() => {});
      findUnlinkedNotes(props.rootPath, props.notes, path, path.split("/").pop()!.replace(/\.md$/i, ""))
        .then((list) => alive && setUnlinked(list))
        .catch(() => {});
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [props.notes, path, backlinksTick]);

  async function linkMention(n: UnlinkedNote, which: UnlinkedNote["mentions"][number] | "all") {
    try {
      const title = path.split("/").pop()!.replace(/\.md$/i, "");
      if (!(await linkInNote(n.note.path, path, title, which))) props.onInfo("That note changed; looking again.");
    } catch (e) {
      props.onError(e instanceof Error ? e.message : String(e));
    }
    setBacklinksTick((t) => t + 1);
  }

  async function toggleSource() {
    const ed = editorRef.current;
    if (!ed) return;
    if (!source) {
      setSourceText(bodyRef.current);
      setSource(true);
    } else {
      if (
        editorWouldRewrite(bodyRef.current) &&
        !(await ask("This note has HTML, footnotes or reference-style links. The formatted editor rewrites them the next time you edit the note. Switch anyway?", {
          title: "Switch to the formatted editor",
          kind: "warning",
        }))
      ) {
        return;
      }
      ed.commands.setContent(bodyRef.current, { contentType: "markdown", emitUpdate: false });
      tidyLoaded(ed);
      setSource(false);
      window.setTimeout(() => ed.commands.focus(), 0);
    }
  }
  const toggleRef = useRef(toggleSource);
  toggleRef.current = toggleSource;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        void toggleRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Cmd/Ctrl+F: find in this note (the sidebar's search keeps Cmd/Ctrl+K)
  const sourceRef = useRef(source);
  sourceRef.current = source;
  useEffect(() => {
    const openFind = () => {
      const ed = editorRef.current;
      if (!ed) return;
      if (sourceRef.current) return cb.current.onInfo("Find is not available in raw markdown mode. Switch back with ⌘/.");
      const { from, to } = ed.state.selection;
      const picked = from !== to ? ed.state.doc.textBetween(from, to, "\n") : "";
      setFindOpen((f) => ({ initial: picked && !picked.includes("\n") ? picked : (f?.initial ?? ""), tick: (f?.tick ?? 0) + 1 }));
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        openFind();
      }
    };
    window.addEventListener("keydown", onKey);
    const off = onCommand("find", openFind);
    return () => {
      window.removeEventListener("keydown", onKey);
      off();
    };
  }, []);

  // a note opened from the sidebar search: highlight the searched words and scroll to the first
  useEffect(() => {
    if (!editor) return;
    const apply = (terms: string[]) => {
      if (sourceRef.current || editor.isDestroyed) return;
      setFindOpen(null);
      setHighlights(editor, terms);
      scrollToCurrent(editor);
    };
    const first = takeHighlight(path);
    // (the editor tidies the loaded note right after it is created: wait for that)
    const t = first ? window.setTimeout(() => apply(first), 80) : 0;
    const off = onHighlightRequest((p, terms) => {
      if (p !== path) return false;
      apply(terms);
      return true;
    });
    return () => {
      window.clearTimeout(t);
      off();
    };
  }, [editor, path]);

  async function onExportHtml() {
    try {
      const out = await exportHtml(editor!, noteDirOf(path), noteBaseOf(path));
      if (out) cb.current.onInfo(`Exported to ${out}`);
    } catch (e) {
      cb.current.onError(`Could not export: ${e}`);
    }
  }

  // The webview's own print dialog (window.print() does nothing in the macOS webview); "PDF" is in that dialog.
  async function onPrint() {
    try {
      await invoke("plugin:webview|print");
    } catch (e) {
      cb.current.onError(`Could not open the print dialog: ${e}. You can still use the HTML export.`);
    }
  }

  // command palette actions that live in this component
  const paletteActions = useRef({ exportHtml: onExportHtml, print: onPrint });
  paletteActions.current = { exportHtml: onExportHtml, print: onPrint };
  useEffect(() => {
    const offs = [
      onCommand("toggle-source", () => void toggleRef.current()),
      onCommand("toggle-backlinks", () =>
        setBacklinksOpen((open) => {
          rememberBacklinksOpen = !open;
          return !open;
        })
      ),
      onCommand("export-html", () => void paletteActions.current.exportHtml()),
      onCommand("print", () => void paletteActions.current.print()),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  // the note may have changed while the picker was open (reloaded from disk): only touch the date that was clicked
  const stillThere = (d: ClickedDate) => d.to <= editor!.state.doc.content.size && editor!.state.doc.textBetween(d.from, d.to) === d.text;

  function replaceDate(date: Date) {
    const d = pickedDate!;
    setPickedDate(null);
    if (!editor!.isEditable || !stillThere(d)) return;
    const iso = toIso(date);
    if (iso !== d.text) editor!.view.dispatch(editor!.state.tr.insertText(iso, d.from, d.to));
  }

  function editDateAsText() {
    const d = pickedDate!;
    setPickedDate(null);
    if (stillThere(d)) editor!.commands.focus(d.to);
  }

  if (!editor) return null;

  return (
    <div className="editor">
      {source ? (
        <div className="toolbar">
          <div className="toolbar-group">
            <button className="active" title="Back to the formatted editor (⌘/)" onMouseDown={(e) => e.preventDefault()} onClick={toggleSource}>
              MD
            </button>
          </div>
          <span className="source-hint">
            {sourceWarning ? "Raw markdown: this note has HTML, footnotes or reference links that the formatted editor would rewrite." : "Editing raw markdown"}
          </span>
        </div>
      ) : (
      <Toolbar
        editor={editor}
        onPickImage={() => fileInput.current?.click()}
        onPickFile={() => attachInput.current?.click()}
        noteLinks={noteLinks(props.notes, noteDirOf(path))}
        onExportHtml={() => void onExportHtml()}
        onPrint={() => void onPrint()}
        onToggleSource={toggleSource}
      />
      )}
      <input
        ref={attachInput}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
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
      {conflict && !gone && (
        <div className="banner">
          <span>This note changed on disk.</span>
          <button onClick={useDisk}>Reload</button>
          <button onClick={() => void keepMine()}>Keep mine</button>
        </div>
      )}
      {conflict && gone && (
        <div className="banner">
          <span>This note was deleted or moved outside Notekeeper.</span>
          <button onClick={() => void keepMine()}>Keep it (save again)</button>
          <button
            onClick={() => {
              dirty.current = false;
              releaseUnsaved(path);
              cb.current.onGone();
            }}
          >
            Close note
          </button>
        </div>
      )}
      {removed.map((href) => (
        <div className="banner" key={href}>
          <span>“{decodeURIComponent(href.split("/").pop() ?? href)}” was removed from this note. Delete the file too? This can't be undone.</span>
          <button onClick={() => void deleteFile(href)}>Delete file</button>
          <button onClick={() => keepFile(href)}>Keep file</button>
        </div>
      ))}
      <div className="labelbar">
        {labels.map((ref) => {
          const l = displayName(props.registry, ref);
          if (!l) return null; // unknown ID: not shown, but kept in the note
          return (
            <span
              className="chip"
              key={ref}
              style={chipStyle(l, props.labelColors)}
              title="Right-click to rename or change the color"
              onContextMenu={(e) => {
                e.preventDefault();
                props.onLabelMenu(l, e.clientX, e.clientY);
              }}
            >
              # {l}
              <button onClick={() => removeLabel(ref)} title="Remove label">×</button>
            </span>
          );
        })}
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
      {source && (
        <div className="source-wrap">
          <textarea
            className="source"
            autoFocus
            spellCheck={props.spellcheck}
            value={sourceText}
            readOnly={props.locked}
            onChange={(e) => {
              setSourceText(e.target.value);
              bodyRef.current = e.target.value;
              scheduleSave();
            }}
          />
        </div>
      )}
      {find && !source && (
        <FindBar editor={editor} initial={find.initial} focusTick={find.tick} readOnly={props.locked} onClose={() => setFindOpen(null)} />
      )}
      <div className={"editor-body" + (fullWidth ? " full-width" : "")} style={source ? { display: "none" } : undefined}>
        <div className="editor-content" ref={scroller}>
          <EditorContent editor={editor} />
          <TableControls editor={editor} scroller={scroller} onError={(m) => cb.current.onError(m)} />
          <CodeBlockControls editor={editor} scroller={scroller} onInfo={(m) => cb.current.onInfo(m)} />
        </div>
        {!source && <Outline editor={editor} scroller={scroller} />}
      </div>
      {pickedDate && !source && !props.locked && (
        <DatePicker
          key={pickedDate.from}
          value={pickedDate.date}
          anchor={pickedDate.anchor}
          onPick={replaceDate}
          onEditText={editDateAsText}
          onClose={(refocus) => {
            setPickedDate(null);
            if (refocus) editor.view.focus();
          }}
        />
      )}
      {viewing && <AttachmentViewer path={viewing} onOpen={() => void openInApp(viewing)} onClose={() => setViewing(null)} />}
      {linkPop && preview && (
        <NotePreview
          data={preview}
          x={linkPop.x}
          y={linkPop.y}
          onClose={() => setLinkPop(null)}
          onOpen={() => {
            setLinkPop(null);
            openLink(linkPop.href);
          }}
        />
      )}
      {mention && (
        <NotePicker items={pickerItems} index={mentionRef.current.index} x={mention.x} y={mention.y} onPick={pickNote} onHover={setMentionIndex} />
      )}
      {(backlinks.length > 0 || unlinked.length > 0) && (
        <div className="backlinks">
          <button
            className="backlinks-head"
            onClick={() => {
              rememberBacklinksOpen = !backlinksOpen;
              setBacklinksOpen(!backlinksOpen);
            }}
          >
            {backlinksOpen ? "▾" : "▸"}{" "}
            {[
              backlinks.length > 0 && `Linked from ${backlinks.length} ${backlinks.length === 1 ? "note" : "notes"}`,
              unlinked.length > 0 && `${unlinked.length} unlinked ${unlinked.length === 1 ? "mention" : "mentions"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </button>
          {backlinksOpen && (
            <div className="backlinks-list">
              {backlinks.map((n) => (
                <div key={n.path} className="backlink" onClick={() => props.onOpenPath(n.path)} title={n.path}>
                  <span className="backlink-name">{n.name}</span>
                  <span className="backlink-folder">{n.path.slice(props.rootPath.length + 1, n.path.length - n.name.length - 4).replace(/\/$/, "")}</span>
                </div>
              ))}
              {unlinked.length > 0 && <div className="backlinks-sub">Unlinked mentions</div>}
              {unlinked.map((n) => (
                <div key={n.note.path} className="unlinked">
                  <div className="unlinked-head">
                    <span className="backlink-name" onClick={() => props.onOpenPath(n.note.path)} title={n.note.path}>
                      {n.note.name}
                    </span>
                    {n.mentions.length > 1 && (
                      <button className="unlinked-btn" onClick={() => void linkMention(n, "all")}>
                        Link all {n.mentions.length}
                      </button>
                    )}
                  </div>
                  {n.mentions.slice(0, 5).map((m) => (
                    <div key={m.start} className="unlinked-row">
                      <span className="unlinked-snippet">
                        {m.before}
                        <mark>{m.text}</mark>
                        {m.after}
                      </span>
                      <button className="unlinked-btn" onClick={() => void linkMention(n, m)}>
                        Link
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className={"status " + status}>
        {!source && (
          <button
            className="width-toggle"
            title={fullWidth ? "Back to the set text width" : "Full width"}
            aria-label={fullWidth ? "Back to the set text width" : "Full width"}
            aria-pressed={fullWidth}
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleFullWidth}
          >
            <WidthIcon full={fullWidth} />
          </button>
        )}
        <span>
          {shownWords} {shownWords === 1 ? "word" : "words"} · {status === "saved" ? "Saved" : status === "saving" ? "Saving…" : "Save failed"}
        </span>
      </div>
    </div>
  );
}
