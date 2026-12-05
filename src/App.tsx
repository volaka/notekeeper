import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { exists, readTextFile } from "@tauri-apps/plugin-fs";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import Tabs from "./Tabs";
import QuickSwitcher from "./QuickSwitcher";
import CommandPalette from "./CommandPalette";
import { emitCommand, useRegisterCommands } from "./lib/commands";
import TrashDialog from "./TrashDialog";
import TemplateDialog from "./TemplateDialog";
import DatePicker from "./DatePicker";
import { createFromTemplate, ensureDailyNote, listTemplates, type TemplateInfo } from "./lib/dailyFiles";
import TasksDialog from "./TasksDialog";
import { toggleTaskInFile } from "./lib/tasksScan";
import type { NoteTask } from "./lib/tasks";
import HistoryDialog from "./HistoryDialog";
import { historySettings, moveHistory, snapshotText } from "./lib/historyStore";
import { writeTextAtomic } from "./lib/atomic";
import Welcome from "./Welcome";
import { configPaths, DEFAULT_SETTINGS, loadConfig, PALETTE_IDS, saveConfig, settingsFrom, type Config, type Settings, type SortMode } from "./lib/config";
import { exportNotesZip } from "./lib/backup";
import { linkTitleSettings } from "./lib/ShortLinks";
import SettingsDialog from "./Settings";
import LabelColorMenu from "./LabelColorMenu";
import type { LabelColors } from "./lib/labelColors";
import { colorsOf, displayNames, renameLabel, setLabelColor, type Registry } from "./lib/labelRegistry";
import { convertNotes, idsFor, moveColors, notesToConvert, readRegistry, updateRegistry } from "./lib/labelStore";
import { autoEmptyTrash, createFolder, isInside, moveEntry, renameEntry, trashEntry } from "./lib/fsops";
import { collectLabels, flattenNotes, normalizeLabel, resolveLabels } from "./lib/labels";
import { EXTERNAL_CHANGE_EVENT, watchNotes } from "./lib/externalChanges";
import { resolveNoteHref } from "./lib/links";
import { fixLinksAfterMove } from "./lib/linkfix";
import { createNote, listTree, readNote, writeNote, type Note, type TreeNode } from "./lib/notes";

const parentOf =(path: string) => path.replace(/[\\/][^\\/]*$/, "");

export default function App() {
  const [ready, setReady] = useState(false);
  const [notesPath, setNotesPath] = useState<string | null>(null);
  const [message, setMessage] = useState<string>();
  const [blocked, setBlocked] = useState(false); // the settings file must not be replaced
  const [rawTree, setTree] = useState<TreeNode[]>([]); // labels as written in the files (IDs)
  const [registry, setRegistry] = useState<Registry>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [version, setVersion] = useState(0); // bumped to force the editor to reload the same note from disk
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tabs, setTabs] = useState<string[]>([]);
  const [legacyColors, setLegacyColors] = useState<LabelColors>({}); // from config.json, until moved to labels.json
  const [labelMenu, setLabelMenu] = useState<{ label: string; x: number; y: number } | null>(null);
  const [configFile, setConfigFile] = useState("");
  const sort = settings.sort;
  const [trashOpen, setTrashOpen] = useState(false);
  const [tplDialog, setTplDialog] = useState<{ dir: string; templates: TemplateInfo[] } | null>(null);
  const [dailyPicker, setDailyPicker] = useState<DOMRect | null>(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [historyFor, setHistoryFor] = useState<string | null>(null); // note whose history dialog is open
  const [locked, setLocked] = useState(false); // the editor is read-only while a file is renamed, moved or deleted
  const [toast, setToast] = useState<{ text: string; kind: "error" | "info" } | null>(null);

  const flushRef = useRef<(() => Promise<void>) | null>(null);
  const busyRef = useRef(0); // > 0 while the app itself changes files
  const cfgRef = useRef<Config | null>(null);
  // async actions must see the *current* selection, not the one from when they started
  const selectedRef = useRef<string | null>(null);
  const tabsRef = useRef<string[]>([]);
  const setTabList = (next: string[]) => {
    tabsRef.current = next;
    setTabs(next);
    void persist({ openTabs: next });
  };
  const select = (path: string | null) => {
    selectedRef.current = path;
    setSelected(path);
  };

  const showError = (text: string) => setToast({ text, kind: "error" });
  const showInfo = (text: string) => setToast({ text, kind: "info" });

  const refresh = useCallback(async (root: string) => {
    try {
      setRegistry(await readRegistry(root));
    } catch (e) {
      setToast({ text: e instanceof Error ? e.message : String(e), kind: "error" }); // keep the labels we had
    }
    const t = await listTree(root);
    setTree(t);
    return t;
  }, []);
  // the rest of the app sees label names, never IDs
  const tree = useMemo(() => resolveLabels(rawTree, (refs) => displayNames(registry, refs)), [rawTree, registry]);
  const labelColors = useMemo<LabelColors>(() => ({ ...legacyColors, ...colorsOf(registry) }), [legacyColors, registry]);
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
    historySettings.intervalMs = settings.historyMinutes * 60_000;
    historySettings.keep = settings.historyKeep;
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
        const loaded = await loadConfig();
        if (loaded.kind === "damaged") {
          setMessage(`Your settings file could not be used, so Notekeeper is starting fresh. A copy was kept at ${loaded.backup}. Choose your notes folder again.`);
        } else if (loaded.kind === "newer") {
          setBlocked(true);
          setMessage("Your settings were saved by a newer Notekeeper. Update this one to continue; the settings file has not been changed.");
        } else if (loaded.kind === "ok") {
          const cfg = loaded.config;
          // applied even if the folder is gone: choosing another one saves these, not the defaults
          setSettings(settingsFrom(cfg as unknown as Record<string, unknown>));
          setLegacyColors(cfg.labelColors ?? {});
          if (await exists(cfg.notesPath)) {
            cfgRef.current = cfg;
            setNotesPath(cfg.notesPath);
            await refresh(cfg.notesPath);
            if (cfg.trashDays) await autoEmptyTrash(cfg.notesPath, cfg.trashDays).catch(() => {});
            const restored: string[] = [];
            for (const p of cfg.openTabs ?? []) {
              if (isInside(p, cfg.notesPath) && (await exists(p)) && !restored.includes(p)) restored.push(p);
            }
            let active = restored[0];
            if (cfg.lastNote && isInside(cfg.lastNote, cfg.notesPath) && (await exists(cfg.lastNote))) {
              if (!restored.includes(cfg.lastNote)) restored.push(cfg.lastNote);
              active = cfg.lastNote;
            }
            tabsRef.current = restored;
            setTabs(restored);
            if (active) {
              setNote(await readNote(active));
              select(active);
            }
          } else {
            setMessage(`The folder ${cfg.notesPath} no longer exists. Choose another one.`);
          }
        }
      } catch (e) {
        // before the settings are loaded, choosing a folder would write new ones over them
        if (!cfgRef.current) setBlocked(true);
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

  // Watch the notes folder: refresh the tree and let the open editor re-check its file.
  useEffect(() => {
    if (!notesPath) return;
    let cancelled = false;
    let unwatch: (() => void) | undefined;
    watchNotes(notesPath, () => {
      void refresh(notesPath).catch(() => {});
      window.dispatchEvent(new Event(EXTERNAL_CHANGE_EVENT));
    })
      .then((u) => (cancelled ? u() : (unwatch = u)))
      .catch((e) => console.error("Could not watch the notes folder", e)); // the focus/poll checks still work
    return () => {
      cancelled = true;
      unwatch?.();
    };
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

  // A save that lands after the file moved would bring the old file back, so nobody types meanwhile.
  const attemptLocked = (fn: () => Promise<void>) => {
    setLocked(true);
    return attempt(fn).finally(() => setLocked(false));
  };

  async function chooseFolder() {
    // The picker is opened by the Rust side, which also grants file access to the folder that was picked.
    let dir: string | null;
    try {
      dir = await invoke<string | null>("choose_notes_dir");
    } catch (e) {
      setMessage(`Could not use that folder: ${e}`);
      return;
    }
    if (!dir) return; // cancelled
    try {
      await flush();
      cfgRef.current = { notesPath: dir, ...settings, labelColors: legacyColors };
      setRegistry({});
      await saveConfig(cfgRef.current);
      setMessage(undefined);
      select(null);
      setNote(null);
      tabsRef.current = [];
      setTabs([]);
      setRenamingPath(null);
      setNotesPath(dir);
      await refresh(dir);
    } catch (e) {
      setMessage(`Could not use that folder: ${e}`);
    }
  }

  // Always reads from disk, so it also serves as "reopen after the path changed".
  async function openNote(path: string) {
    let n: Note;
    try {
      n = await readNote(path);
    } catch (e) {
      if (tabsRef.current.includes(path)) setTabList(tabsRef.current.filter((p) => p !== path)); // a dead tab
      throw e;
    }
    setNote(n);
    select(path);
    if (!tabsRef.current.includes(path)) setTabList([...tabsRef.current, path]);
    void persist({ lastNote: path });
  }

  function closeTab(path: string) {
    void attempt(async () => {
      const list = tabsRef.current;
      const i = list.indexOf(path);
      if (i < 0) return;
      const wasActive = selectedRef.current === path;
      if (wasActive) await flush();
      const next = list.filter((p) => p !== path);
      setTabList(next);
      if (!wasActive) return;
      const neighbor = next[i] ?? next[i - 1];
      if (neighbor) await openNote(neighbor);
      else {
        select(null);
        setNote(null);
      }
    });
  }

  // Ctrl+Tab / Ctrl+Shift+Tab: next / previous tab
  function cycleTab(step: number) {
    const list = tabsRef.current;
    const i = selectedRef.current ? list.indexOf(selectedRef.current) : -1;
    if (list.length < 2 || i < 0) return;
    const target = list[(i + step + list.length) % list.length];
    void attempt(() => openNote(target));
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
    await moveHistory(root, node.path, newPath);
    const t = await refresh(root);
    const changed = await fixLinksAfterMove(root, flattenNotes(t).map((n) => n.path), moves);
    // open tabs follow the notes
    setTabList(tabsRef.current.map((p) => (isInside(p, node.path) ? newPath + p.slice(node.path.length) : p)));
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

  // Daily notes: opens (creating if needed) the note of `date`. Plain function for a future command palette.
  function openDailyNote(date: Date = new Date()) {
    void attempt(async () => {
      await flush();
      const { path } = await ensureDailyNote(notesPath!, settings, date);
      await refresh(notesPath!);
      await openNote(path);
    });
  }

  // Templates: shows the template picker; the note goes into `dir` (default: next to the open note).
  function newFromTemplate(dir?: string) {
    void attempt(async () => {
      const target = dir ?? (selectedRef.current ? parentOf(selectedRef.current) : notesPath!);
      setTplDialog({ dir: target, templates: await listTemplates(notesPath!, settings) });
    });
  }

  function createFromTemplateNamed(template: TemplateInfo, name: string) {
    const dir = tplDialog!.dir;
    void attempt(async () => {
      const path = await createFromTemplate(dir, template, name);
      setTplDialog(null);
      await flush();
      await refresh(notesPath!);
      await openNote(path);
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
    void attemptLocked(async () => {
      await flush();
      const newPath = await renameEntry(node.path, node.kind, name);
      await followMove(node, newPath);
    });
  }

  function onMove(node: TreeNode, destDir: string) {
    void attemptLocked(async () => {
      await flush();
      const newPath = await moveEntry(node.path, destDir, node.kind);
      await followMove(node, newPath);
    });
  }

  // Delete = move to the trash (restorable from the Trash dialog).
  function onDelete(node: TreeNode) {
    void attemptLocked(async () => {
      await flush(); // settle any pending save before the file moves
      await trashEntry(notesPath!, node.path, node.kind);
      const remaining = tabsRef.current.filter((p) => !isInside(p, node.path));
      const closedActive = !!selectedRef.current && isInside(selectedRef.current, node.path);
      const at = selectedRef.current ? tabsRef.current.indexOf(selectedRef.current) : -1;
      setTabList(remaining);
      if (closedActive) {
        const neighbor = remaining[at] ?? remaining[at - 1];
        if (neighbor) await openNote(neighbor);
        else {
          select(null);
          setNote(null);
        }
      }
      await refresh(notesPath!);
      showInfo(`Moved “${node.name}” to the trash.`);
    });
  }

  function onHistory(node: Extract<TreeNode, { kind: "note" }>) {
    void attempt(async () => {
      if (selectedRef.current === node.path) await flush(); // the dialog compares with what is on disk
      setHistoryFor(node.path);
    });
  }

  // Restores a snapshot. The current version is snapshotted first, so the restore can be undone.
  function onRestoreHistory(path: string, text: string) {
    setHistoryFor(null);
    void attemptLocked(async () => {
      if (selectedRef.current === path) await flush();
      try {
        await snapshotText(notesPath!, path, await readTextFile(path), true);
      } catch (e) {
        throw new Error(`Could not keep the current version, so nothing was restored: ${e}`);
      }
      await writeTextAtomic(path, text);
      await refresh(notesPath!);
      if (selectedRef.current === path) {
        setNote(await readNote(path));
        setVersion((v) => v + 1);
      }
      showInfo("Version restored. The previous version is in the history.");
    });
  }

  function updateSettings(patch: Partial<Settings>) {
    setSettings((prev) => ({ ...prev, ...patch }));
    void persist(patch);
    if (patch.trashDays && notesPath) void autoEmptyTrash(notesPath, patch.trashDays).catch(() => {});
  }

  // Creates IDs for label names (the editor calls this when it saves).
  async function labelIds(names: string[]): Promise<Map<string, string>> {
    const { reg, ids } = await idsFor(notesPath!, names);
    setRegistry(reg);
    return ids;
  }

  function dropLegacyColors() {
    setLegacyColors({});
    void persist({ labelColors: {} });
  }

  // Notes with label names are rewritten to use IDs, after asking. False = the user said no.
  async function convertLabels(): Promise<boolean> {
    const root = notesPath!;
    await flush();
    const pending = await notesToConvert(root);
    if (pending.length > 0) {
      const count = `${pending.length} ${pending.length === 1 ? "note" : "notes"}`;
      const yes = await ask(
        `${count} will be rewritten to use label IDs from labels.json, which changes their modified date. Back up your notes folder first. If you choose “Not now”, each note is still converted the next time it is saved.`,
        { title: "Convert labels", kind: "warning", okLabel: "Convert", cancelLabel: "Not now" }
      );
      if (!yes) return false;
    }
    setRegistry(await moveColors(root, legacyColors));
    const failed = await convertNotes(root, pending);
    if (failed === 0) dropLegacyColors();
    await refresh(root);
    const current = selectedRef.current;
    if (current && pending.includes(current)) {
      setNote(await readNote(current));
      setVersion((v) => v + 1);
    }
    if (failed > 0) throw new Error(`Could not convert the labels of ${failed} ${failed === 1 ? "note" : "notes"}.`);
    return true;
  }

  // offered once each time a notes folder is opened
  const offeredFor = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !notesPath || offeredFor.current === notesPath) return;
    offeredFor.current = notesPath;
    void attemptLocked(async () => {
      await convertLabels();
    });
  }, [ready, notesPath]);

  function pickLabelColor(color: string | null) {
    if (!labelMenu) return;
    const label = labelMenu.label;
    setLabelMenu(null);
    void attempt(async () => {
      setRegistry(await updateRegistry(notesPath!, (reg) => setLabelColor(reg, label, color)));
      if (label in legacyColors) {
        const next = { ...legacyColors };
        delete next[label];
        setLegacyColors(next);
        void persist({ labelColors: next });
      }
    });
  }

  // Only labels.json changes: notes point at the label's ID.
  function onRenameLabel(name: string) {
    if (!labelMenu) return;
    const from = labelMenu.label;
    const to = normalizeLabel(name);
    setLabelMenu(null);
    if (!to || to === from) return;
    void attemptLocked(async () => {
      if (!(await convertLabels())) {
        showInfo("The label was not renamed: notes have to be converted first.");
        return;
      }
      setRegistry(await updateRegistry(notesPath!, (reg) => renameLabel(reg, from, to)));
    });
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

  // Checking a task in the Tasks view: only that line of the file changes. The open note is flushed first (so its
  // pending edits are in the file we patch) and reloaded after (tabs hold only paths; the editor holds the open note).
  async function onToggleTask(task: NoteTask) {
    await attempt(async () => {
      if (selectedRef.current === task.path) await flush();
      if (!(await toggleTaskInFile(task))) {
        showInfo(`“${task.noteName}” changed since the tasks were read. The list was refreshed.`);
        return;
      }
      if (selectedRef.current === task.path) {
        setNote(await readNote(task.path));
        setVersion((v) => v + 1);
      }
      await refresh(notesPath!).catch(() => {});
    });
  }

  // Open the note of a task and scroll to it (best effort: the n-th task item of the editor).
  function onOpenTask(task: NoteTask) {
    setTasksOpen(false);
    void attempt(async () => {
      if (selectedRef.current !== task.path) {
        await flush();
        await openNote(task.path);
      }
      for (let i = 0; i < 20; i++) {
        const el = document.querySelectorAll(".ProseMirror li[data-type='taskItem']")[task.index];
        if (el && selectedRef.current === task.path) {
          el.scrollIntoView({ block: "center" });
          el.classList.add("task-flash");
          window.setTimeout(() => el.classList.remove("task-flash"), 1500);
          return;
        }
        await new Promise((r) => setTimeout(r, 50));
      }
    });
  }

  function onGone() {
    const gone = selectedRef.current;
    if (gone) setTabList(tabsRef.current.filter((p) => p !== gone));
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
        if (e.shiftKey) newFromTemplate();
        else onNewNote(selected ? parentOf(selected) : notesPath);
      } else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        openDailyNote();
      } else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.key.toLowerCase() === "o" || e.key.toLowerCase() === "p")) {
        e.preventDefault();
        setSwitcherOpen((open) => !open);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.ctrlKey && e.key === "Tab") {
        e.preventDefault();
        cycleTab(e.shiftKey ? -1 : 1);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        setTasksOpen((open) => !open);
      } else if (e.key === "F2" && selected) {
        e.preventDefault();
        setRenamingPath(selected);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notesPath, selected, settings]);

  // Command palette: the app's actions (other features add theirs with useRegisterCommands too).
  const openNode = () => allNotes.find((n) => n.path === selectedRef.current);
  const hasNote = () => !!notesPath && !!selectedRef.current;
  const inFolder = () => (selectedRef.current ? parentOf(selectedRef.current) : notesPath!);
  useRegisterCommands(() => [
    { id: "note.new", title: "New note", shortcut: "Mod+N", when: () => !!notesPath, run: () => onNewNote(inFolder()) },
    { id: "folder.new", title: "New folder", when: () => !!notesPath, run: () => onNewFolder(inFolder()) },
    { id: "note.rename", title: "Rename note", shortcut: "F2", when: hasNote, run: () => setRenamingPath(selectedRef.current) },
    { id: "note.move", title: "Move note to…", when: hasNote, run: () => emitCommand("move-note") },
    { id: "note.delete", title: "Delete note (move to trash)", when: () => !!openNode(), run: () => { const n = openNode(); if (n) onDelete(n); } },
    { id: "note.pin", title: "Pin or unpin note", when: () => !!openNode(), run: () => { const n = openNode(); if (n) onTogglePin(n); } },
    { id: "note.reveal", title: "Reveal note in file manager", when: hasNote, run: () => void attempt(() => revealItemInDir(selectedRef.current!)) },
    { id: "switcher.open", title: "Go to note…", shortcut: "Mod+O", when: () => !!notesPath, run: () => setSwitcherOpen(true) },
    { id: "search.focus", title: "Search notes", shortcut: "Mod+K", when: () => !!notesPath, run: () => emitCommand("focus-search") },
    { id: "editor.source", title: "Toggle raw markdown", shortcut: "Mod+/", when: hasNote, run: () => emitCommand("toggle-source") },
    { id: "editor.backlinks", title: "Toggle backlinks", when: hasNote, run: () => emitCommand("toggle-backlinks") },
    { id: "export.html", title: "Export as HTML", when: hasNote, run: () => emitCommand("export-html") },
    { id: "export.print", title: "Print or save as PDF", when: hasNote, run: () => emitCommand("print") },
    { id: "backup.zip", title: "Back up notes as zip", when: () => !!notesPath, run: () => void onExportZip() },
    { id: "settings.open", title: "Open settings", when: () => !!notesPath, run: () => setSettingsOpen(true) },
    { id: "settings.folder", title: "Choose notes folder…", when: () => !!notesPath, run: () => void chooseFolder() },
    {
      id: "theme.toggle",
      title: "Toggle dark / light theme",
      when: () => !!notesPath,
      run: () => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" }),
    },
    {
      id: "palette.cycle",
      title: "Cycle color palette",
      when: () => !!notesPath,
      run: () => updateSettings({ palette: PALETTE_IDS[(PALETTE_IDS.indexOf(settings.palette) + 1) % PALETTE_IDS.length] }),
    },
    { id: "daily.today", title: "Open today's daily note", shortcut: "Mod+D", when: () => !!notesPath, run: () => openDailyNote() },
    {
      id: "daily.pick",
      title: "Open daily note for a date…",
      when: () => !!notesPath,
      run: () => setDailyPicker(new DOMRect(window.innerWidth / 2 - 140, 80, 0, 0)),
    },
    { id: "template.new", title: "New note from template…", shortcut: "Mod+Shift+N", when: () => !!notesPath, run: () => newFromTemplate() },
    { id: "tasks.open", title: "Show tasks", shortcut: "Mod+Shift+T", when: () => !!notesPath, run: () => setTasksOpen(true) },
    { id: "history.open", title: "Show version history of note", when: () => !!openNode(), run: () => { const n = openNode(); if (n) onHistory(n); } },
    { id: "editor.outline", title: "Toggle outline", shortcut: "Mod+Shift+O", when: hasNote, run: () => emitCommand("toggle-outline") },
    { id: "editor.find", title: "Find and replace in note", shortcut: "Mod+F", when: hasNote, run: () => emitCommand("find") },
    { id: "trash.open", title: "Open trash", when: () => !!notesPath, run: () => setTrashOpen(true) },
    { id: "tab.close", title: "Close tab", when: hasNote, run: () => closeTab(selectedRef.current!) },
    { id: "tab.next", title: "Next tab", shortcut: "Ctrl+Tab", when: () => tabsRef.current.length > 1, run: () => cycleTab(1) },
    { id: "tab.prev", title: "Previous tab", shortcut: "Ctrl+Shift+Tab", when: () => tabsRef.current.length > 1, run: () => cycleTab(-1) },
  ]);

  if (!ready) return null;
  if (!notesPath) return <Welcome message={message} onChoose={blocked ? undefined : chooseFolder} />;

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
        onNewFromTemplate={newFromTemplate}
        onOpenDaily={() => openDailyNote()}
        onPickDaily={setDailyPicker}
        onRenameStart={setRenamingPath}
        onRenameCommit={onRenameCommit}
        onRenameCancel={() => setRenamingPath(null)}
        onMove={onMove}
        onDelete={onDelete}
        onOpenTrash={() => setTrashOpen(true)}
        onReveal={(node) => void attempt(() => revealItemInDir(node.path))}
        sort={sort}
        onSortChange={onSortChange}
        onTogglePin={onTogglePin}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenTasks={() => setTasksOpen(true)}
        onHistory={onHistory}
        labelColors={labelColors}
        onLabelMenu={(label, x, y) => setLabelMenu({ label, x, y })}
      />
      <main className="main">
        <Tabs tabs={tabs} active={selected} onSelect={(p) => void attempt(() => openNote(p))} onClose={closeTab} />
        {selected && note ? (
          <Editor
            key={`${selected}:${version}`}
            path={selected}
            note={note}
            allLabels={allLabels}
            registry={registry}
            labelIds={labelIds}
            rootPath={notesPath}
            notes={allNotes}
            flushRef={flushRef}
            busyRef={busyRef}
            onLabelsChanged={() => void refresh(notesPath).catch(() => {})}
            onExternalChange={reloadSelected}
            onGone={onGone}
            autosaveMs={settings.autosaveMs}
            locked={locked}
            onOpenPath={(p) => void attempt(() => openNote(p))}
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
          onRename={onRenameLabel}
          onClose={() => setLabelMenu(null)}
        />
      )}
      {switcherOpen && (
        <QuickSwitcher
          notes={allNotes}
          root={notesPath}
          current={selected}
          onClose={() => setSwitcherOpen(false)}
          onPick={(path) => {
            setSwitcherOpen(false);
            void attempt(() => openNote(path));
          }}
        />
      )}
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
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
      {tplDialog && (
        <TemplateDialog
          templates={tplDialog.templates}
          folderLabel={tplDialog.dir === notesPath ? "the top level" : tplDialog.dir.slice(notesPath.length + 1)}
          templatesFolder={settings.templatesFolder}
          onCreate={createFromTemplateNamed}
          onClose={() => setTplDialog(null)}
        />
      )}
      {dailyPicker && (
        <DatePicker
          value={new Date()}
          anchor={dailyPicker}
          onPick={(d) => {
            setDailyPicker(null);
            openDailyNote(d);
          }}
          onClose={() => setDailyPicker(null)}
        />
      )}
      {tasksOpen && (
        <TasksDialog
          notes={allNotes}
          onToggle={onToggleTask}
          onOpen={onOpenTask}
          onClose={() => setTasksOpen(false)}
          onError={showError}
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
      {historyFor && (
        <HistoryDialog
          root={notesPath}
          path={historyFor}
          onClose={() => setHistoryFor(null)}
          onRestore={(text) => onRestoreHistory(historyFor, text)}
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
