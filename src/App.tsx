import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { exists } from "@tauri-apps/plugin-fs";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import Welcome from "./Welcome";
import { loadConfig, saveConfig } from "./lib/config";
import { createNote, listTree, readNote, type Note, type TreeNode } from "./lib/notes";

export default function App() {
  const [ready, setReady] = useState(false);
  const [notesPath, setNotesPath] = useState<string | null>(null);
  const [message, setMessage] = useState<string>();
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  const refresh = useCallback(async (root: string) => setTree(await listTree(root)), []);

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

  async function chooseFolder() {
    const dir = await open({ directory: true, multiple: false });
    if (typeof dir !== "string") return; // cancelled
    try {
      // Picking the folder is the user's grant: allow file access to it.
      await invoke("allow_notes_dir", { path: dir });
      await saveConfig({ notesPath: dir });
      setMessage(undefined);
      setSelected(null);
      setNote(null);
      setNotesPath(dir);
      await refresh(dir);
    } catch (e) {
      setMessage(`Could not use that folder: ${e}`);
    }
  }

  async function selectNote(path: string) {
    setNote(await readNote(path));
    setSelected(path);
  }

  async function newNote() {
    if (!notesPath) return;
    const path = await createNote(notesPath);
    await refresh(notesPath);
    await selectNote(path);
  }

  if (!ready) return null;
  if (!notesPath) return <Welcome message={message} onChoose={chooseFolder} />;

  return (
    <div className="app">
      <Sidebar
        tree={tree}
        selected={selected}
        onSelect={selectNote}
        onNewNote={newNote}
        onChangeFolder={chooseFolder}
        rootName={notesPath.split("/").filter(Boolean).pop() ?? notesPath}
      />
      <main className="main">
        {selected && note ? (
          <Editor key={selected} path={selected} note={note} />
        ) : (
          <div className="placeholder">Select a note or create a new one.</div>
        )}
      </main>
    </div>
  );
}
