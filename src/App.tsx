import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ask, open } from "@tauri-apps/plugin-dialog";
import { exists } from "@tauri-apps/plugin-fs";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import Welcome from "./Welcome";
import { loadConfig, saveConfig } from "./lib/config";
import { createFolder, deleteEntry, isInside, moveEntry, renameEntry } from "./lib/fsops";
import { collectLabels } from "./lib/labels";
import { createNote, listTree, readNote, type Note, type TreeNode } from "./lib/notes";

export default function App() {
  const [ready, setReady] = useState(false);
  const [notesPath, setNotesPath] = useState<string | null>(null);
  const [message, setMessage] = useState<string>();
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const flushRef = useRef<(() => Promise<void>) | null>(null);
  // async actions must see the *current* selection, not the one from when they started
  const selectedRef = useRef<string | null>(null);
  const select = (path: string | null) => {
    selectedRef.current = path;
    setSelected(path);
  };

  const refresh = useCallback(async (root: string) => setTree(await listTree(root)), []);
  const allLabels = useMemo(() => collectLabels(tree), [tree]);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 7000);
    return () => window.clearTimeout(t);
  }, [error]);

  useEffect(() => {
    (async () => {
      try {
        const cfg = await loadConfig();
        if (cfg) {
          if (await exists(cfg.notesPath)) {
            setNotesPath(cfg.notesPath);
            await refresh(cfg.notesPath);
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

  // Runs an action; any failure is shown instead of crashing.
  async function attempt(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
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
      await saveConfig({ notesPath: dir });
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
  }

  // After a rename/move: if the open note was the entry (or inside it), reopen it at its new path.
  async function followSelection(oldPath: string, newPath: string) {
    const current = selectedRef.current;
    if (current && newPath !== oldPath && isInside(current, oldPath)) {
      await openNote(newPath + current.slice(oldPath.length));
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
      await refresh(notesPath!);
      await followSelection(node.path, newPath);
    });
  }

  function onMove(node: TreeNode, destDir: string) {
    void attempt(async () => {
      await flush();
      const newPath = await moveEntry(node.path, destDir);
      await refresh(notesPath!);
      await followSelection(node.path, newPath);
    });
  }

  function onDelete(node: TreeNode) {
    void attempt(async () => {
      const what = node.kind === "folder" ? `the folder “${node.name}” and everything in it` : `the note “${node.name}”`;
      const yes = await ask(`Delete ${what}? This can't be undone.`, { title: "Delete", kind: "warning" });
      if (!yes) return;
      await flush(); // settle any pending save before the file disappears
      await deleteEntry(node.path, node.kind);
      if (selectedRef.current && isInside(selectedRef.current, node.path)) {
        select(null);
        setNote(null);
      }
      await refresh(notesPath!);
    });
  }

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
        onChangeFolder={chooseFolder}
      />
      <main className="main">
        {selected && note ? (
          <Editor
            key={selected}
            path={selected}
            note={note}
            allLabels={allLabels}
            flushRef={flushRef}
            onLabelsChanged={() => void refresh(notesPath)}
          />
        ) : (
          <div className="placeholder">Select a note or create a new one.</div>
        )}
      </main>
      {error && (
        <div className="toast" onClick={() => setError(null)}>
          {error}
        </div>
      )}
    </div>
  );
}
