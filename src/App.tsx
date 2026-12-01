import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { exists } from "@tauri-apps/plugin-fs";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import TrashDialog from "./TrashDialog";
import Welcome from "./Welcome";
import { configPaths, DEFAULT_SETTINGS, loadConfig, saveConfig, settingsFrom, type Config, type Settings, type SortMode } from "./lib/config";
import { exportNotesZip } from "./lib/backup";
import { linkTitleSettings } from "./lib/ShortLinks";
import SettingsDialog from "./Settings";
import LabelColorMenu from "./LabelColorMenu";
import type { LabelColors } from "./lib/labelColors";
import { autoEmptyTrash, createFolder, isInside, moveEntry, renameEntry, trashEntry } from "./lib/fsops";
import { collectLabels, flattenNotes } from "./lib/labels";
import { resolveNoteHref } from "./lib/links";
import { fixLinksAfterMove } from "./lib/linkfix";
import { createNote, listTree, readNote, writeNote, type Note, type TreeNode } from "./lib/notes";

const parentOf = (path: string) => path.replace(/[\\/][^\\/]*$/, "");

export default function App() {
  const [ready, setReady] = useState(false);
  const [notesPath, setNotesPath] = useState<string | null>(null);
  const [message, setMessage] = useState<string>();
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [version, setVersion] = useState(0); // bumped to force the editor to reload the same note from disk
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [labelColors, setLabelColors] = useState<LabelColors>({});
  const [labelMenu, setLabelMenu] = useState<{ label: string; x: number; y: number } | null>(null);
  const [configFile, setConfigFile] = useState("");
  const sort = settings.sort;
  const [trashOpen, setTrashOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: "error" | "info" } | null>(null);

  const flushRef = useRef<(() => Promise<void>) | null>(null);
  const busyRef = useRef(0); // > 0 while the app itself changes files
  const cfgRef = useRef<Config | null>(null);
  // async actions must see the *current* selection, not the one from when they started
  const selectedRef = useRef<string | null>(null);
  const select = (path: string | null) => {
    selectedRef.current = path;
    setSelected(path);
  };

  const showError = (text: string) => setToast({ text, kind: "error" });
  const showInfo = (text: string) => setToast({ text, kind: "info" });

  const refresh = useCallback(async (root: string) => {
    const t = await listTree(root);
    setTree(t);
    return t;
  }, []);
  const allLabels = useMemo(() => collectLabels(tree), [tree]);
  const allNotes = useMemo(() => flattenNotes(tree), [tree]);

  // settings that are applied through the page itself
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.palette = settings.palette;
    root.style.setProperty("--editor-size", `${settings.fontSize}px`);
    root.style.setProperty("--editor-width", { narrow: "620px", normal: "760px", wide: "980px" }[settings.width]);
    linkTitleSettings.enabled = settings.linkTitles;
  }, [settings]);

  useEffect(() => {
    configPaths().then((p) => setConfigFile(p.file)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 7000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Remembers settings (last note, sort) next to the notes folder path.
  async function persist(patch: Partial<Config>) {
    if (!cfgRef.current) return;
    cfgRef.current = { ...cfgRef.current, ...patch };
    try {
      await saveConfig(cfgRef.current);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const cfg = await loadConfig();
        if (cfg) {
          if (await exists(cfg.notesPath)) {
            cfgRef.current = cfg;
            setSettings(settingsFrom(cfg as unknown as Record<string, unknown>));
            setLabelColors(cfg.labelColors ?? {});
            setNotesPath(cfg.notesPath);
            await refresh(cfg.notesPath);
            if (cfg.trashDays) await autoEmptyTrash(cfg.notesPath, cfg.trashDays).catch(() => {});
            if (cfg.lastNote && isInside(cfg.lastNote, cfg.notesPath) && (await exists(cfg.lastNote))) {
              setNote(await readNote(cfg.lastNote));
              select(cfg.lastNote);
            }
          } else {
            setMessage(`The folder ${cfg.notesPath} no longer exists. Choose another one.`);
          }
        }
      } catch (e) {
        setMessage(`Could not load settings: ${e}`);
      }
      setReady(true);
    })();
  }, [refresh]);

  // Save pending edits when the window loses focus or closes.
  useEffect(() => {
    const win = getCurrentWindow();
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    win
      .onCloseRequested(async (event) => {
        event.preventDefault();
        try {
          await Promise.race([flushRef.current?.(), new Promise((r) => setTimeout(r, 2000))]);
        } finally {
          await win.destroy();
        }
      })
      .then((u) => (cancelled ? u() : (unlisten = u)));
    const onBlur = () => void flushRef.current?.();
    window.addEventListener("blur", onBlur);
    return () => {
      cancelled = true;
      unlisten?.();
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Files can change outside the app: re-read the tree when the window comes back to the front.
  useEffect(() => {
    if (!notesPath) return;
    const onFocus = () => void refresh(notesPath).catch(() => {});
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [notesPath, refresh]);

  // Runs an action; any failure is shown instead of crashing. While it runs, disk checks stay quiet.
  async function attempt(fn: () => Promise<void>) {
    busyRef.current++;
    try {
      await fn();
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
    } finally {
      busyRef.current--;
    }
  }

  const flush = async () => {
    await flushRef.current?.();
  };

  async function chooseFolder() {
    const dir = await open({ directory: true, multiple: false });
    if (typeof dir !== "string") return; // cancelled
    try {
      await flush();
      // Picking the folder is the user's grant: allow file access to it.
      await invoke("allow_notes_dir", { path: dir });
      cfgRef.current = { notesPath: dir, ...settings, labelColors };
      await saveConfig(cfgRef.current);
      setMessage(undefined);
      select(null);
      setNote(null);
      setRenamingPath(null);
      setNotesPath(dir);
      await refresh(dir);
    } catch (e) {
      setMessage(`Could not use that folder: ${e}`);
    }
  }

  // Always reads from disk, so it also serves as "reopen after the path changed".
  async function openNote(path: string) {
    setNote(await readNote(path));
    select(path);
    void persist({ lastNote: path });
  }

  // After a rename/move: if the open note was the entry (or inside it), reopen it at its new path.
  async function followSelection(oldPath: string, newPath: string) {
    const current = selectedRef.current;
    if (current && newPath !== oldPath && isInside(current, oldPath)) {
      await openNote(newPath + current.slice(oldPath.length));
    }
  }

  // Notes that move when `node` moves from its path to `newPath` (a folder moves all notes inside it).
  function movesOf(node: TreeNode, newPath: string): Map<string, string> {
    const moves = new Map<string, string>();
    for (const n of flattenNotes([node])) moves.set(n.path, newPath + n.path.slice(node.path.length));
    return moves;
  }

  // Links in other notes (and in the moved ones) must follow the move. Then the open note is reloaded if it changed.
  async function followMove(node: TreeNode, newPath: string) {
    const root = notesPath!;
    if (newPath === node.path) {
      await refresh(root);
      return;
    }
    const moves = movesOf(node, newPath);
    const t = await refresh(root);
    const changed = await fixLinksAfterMove(root, flattenNotes(t).map((n) => n.path), moves);
    await followSelection(node.path, newPath);
    const current = selectedRef.current;
    if (current && changed.includes(current)) {
      setNote(await readNote(current));
      setVersion((v) => v + 1);
    }
    if (changed.length > 0) {
      const others = changed.filter((p) => !isInside(p, newPath));
      if (others.length > 0) showInfo(`Updated links in ${others.length} ${others.length === 1 ? "note" : "notes"}.`);
    }
  }

  function onNewNote(dir: string) {
    void attempt(async () => {
      const path = await createNote(dir);
      await refresh(notesPath!);
      await openNote(path);
      setRenamingPath(path);
    });
  }

  function onNewFolder(dir: string) {
    void attempt(async () => {
      const path = await createFolder(dir);
      await refresh(notesPath!);
      setRenamingPath(path);
    });
  }

  function onRenameCommit(node: TreeNode, name: string) {
    setRenamingPath(null);
    void attempt(async () => {
      await flush();
      const newPath = await renameEntry(node.path, node.kind, name);
      await followMove(node, newPath);
    });
  }

  function onMove(node: TreeNode, destDir: string) {
    void attempt(async () => {
      await flush();
      const newPath = await moveEntry(node.path, destDir, node.kind);
      await followMove(node, newPath);
    });
  }

  // Delete = move to the trash (restorable from the Trash dialog).
  function onDelete(node: TreeNode) {
    void attempt(async () => {
      await flush(); // settle any pending save before the file moves
      await trashEntry(notesPath!, node.path, node.kind);
      if (selectedRef.current && isInside(selectedRef.current, node.path)) {
        select(null);
        setNote(null);
      }
      await refresh(notesPath!);
      showInfo(`Moved “${node.name}” to the trash.`);
    });
  }

  function updateSettings(patch: Partial<Settings>) {
    setSettings((prev) => ({ ...prev, ...patch }));
    void persist(patch);
    if (patch.trashDays && notesPath) void autoEmptyTrash(notesPath, patch.trashDays).catch(() => {});
  }

  function pickLabelColor(color: string | null) {
    if (!labelMenu) return;
    const next = { ...labelColors };
    if (color) next[labelMenu.label] = color;
    else delete next[labelMenu.label];
    setLabelColors(next);
    void persist({ labelColors: next });
    setLabelMenu(null);
  }

  function onSortChange(mode: SortMode) {
    updateSettings({ sort: mode });
  }

  async function onExportZip() {
    try {
      const out = await exportNotesZip(notesPath!);
      if (out) showInfo(`Backup saved to ${out}`);
    } catch (e) {
      showError(`Could not create the backup: ${e}`);
    }
  }

  // Pinned notes carry `pinned: true` in their frontmatter.
  function onTogglePin(node: Extract<TreeNode, { kind: "note" }>) {
    void attempt(async () => {
      if (selectedRef.current === node.path) await flush();
      const n = await readNote(node.path);
      const fm = { ...n.frontmatter };
      if (node.pinned) delete fm.pinned;
      else fm.pinned = true;
      await writeNote(node.path, { frontmatter: fm, body: n.body });
      await refresh(notesPath!);
      if (selectedRef.current === node.path) {
        setNote(await readNote(node.path));
        setVersion((v) => v + 1);
      }
    });
  }

  // ⌘-click on a link to another note
  function onOpenNoteLink(href: string) {
    const from = selectedRef.current;
    if (!from || !notesPath) return;
    void attempt(async () => {
      const target = resolveNoteHref(parentOf(from), href, notesPath);
      if (!target || !(await exists(target))) {
        showError(`There is no note at “${decodeURI(href)}”.`);
        return;
      }
      await flush();
      await openNote(target);
    });
  }

  // The open note changed on disk and there was nothing unsaved (or the user chose the disk version).
  function reloadSelected() {
    const path = selectedRef.current;
    if (!path) return;
    void attempt(async () => {
      setNote(await readNote(path));
      setVersion((v) => v + 1);
    });
  }

  function onGone() {
    select(null);
    setNote(null);
    showError("The open note was deleted or moved outside Notekeeper.");
    if (notesPath) void refresh(notesPath).catch(() => {});
  }

  // Shortcuts: Cmd/Ctrl+N new note (next to the open note), F2 rename the open note. (Cmd/Ctrl+K/F: search, in Sidebar.)
  useEffect(() => {
    if (!notesPath) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        onNewNote(selected ? parentOf(selected) : notesPath);
      } else if (e.key === "F2" && selected) {
        e.preventDefault();
        setRenamingPath(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notesPath, selected]);

  if (!ready) return null;
  if (!notesPath) return <Welcome message={message} onChoose={chooseFolder} />;

  return (
    <div className="app">
      <Sidebar
        tree={tree}
        rootPath={notesPath}
        selected={selected}
        renamingPath={renamingPath}
        onSelect={(path) => void attempt(() => openNote(path))}
        onNewNote={onNewNote}
        onNewFolder={onNewFolder}
        onRenameStart={setRenamingPath}
        onRenameCommit={onRenameCommit}
        onRenameCancel={() => setRenamingPath(null)}
        onMove={onMove}
        onDelete={onDelete}
        onOpenTrash={() => setTrashOpen(true)}
        sort={sort}
        onSortChange={onSortChange}
        onTogglePin={onTogglePin}
        onOpenSettings={() => setSettingsOpen(true)}
        labelColors={labelColors}
        onLabelMenu={(label, x, y) => setLabelMenu({ label, x, y })}
      />
      <main className="main">
        {selected && note ? (
          <Editor
            key={`${selected}:${version}`}
            path={selected}
            note={note}
            allLabels={allLabels}
            rootPath={notesPath}
            notes={allNotes}
            flushRef={flushRef}
            busyRef={busyRef}
            onLabelsChanged={() => void refresh(notesPath).catch(() => {})}
            onExternalChange={reloadSelected}
            onGone={onGone}
            autosaveMs={settings.autosaveMs}
            labelColors={labelColors}
            onLabelMenu={(label, x, y) => setLabelMenu({ label, x, y })}
            spellcheck={settings.spellcheck}
            onOpenNoteLink={onOpenNoteLink}
            onInfo={showInfo}
            onError={showError}
          />
        ) : (
          <div className="placeholder">Select a note or create a new one.  (⌘N)</div>
        )}
      </main>
      {labelMenu && (
        <LabelColorMenu
          label={labelMenu.label}
          x={labelMenu.x}
          y={labelMenu.y}
          colors={labelColors}
          onPick={pickLabelColor}
          onClose={() => setLabelMenu(null)}
        />
      )}
      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          notesPath={notesPath}
          configFile={configFile}
          onChange={updateSettings}
          onChooseFolder={() => void chooseFolder()}
          onExportZip={onExportZip}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {trashOpen && (
        <TrashDialog
          root={notesPath}
          onClose={() => setTrashOpen(false)}
          onChanged={() => void refresh(notesPath).catch(() => {})}
          onError={showError}
        />
      )}
      {toast && (
        <div className={"toast " + toast.kind} onClick={() => setToast(null)}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
