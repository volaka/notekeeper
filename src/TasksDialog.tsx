import { useEffect, useMemo, useState } from "react";
import { formatNoteDate } from "./lib/dates";
import type { NoteNode } from "./lib/labels";
import { dueBucket, groupTasks, type NoteTask, type TaskGroupBy } from "./lib/tasks";
import { scanTasks } from "./lib/tasksScan";

// All tasks of all notes. Checking one rewrites its line in the note (onToggle); clicking the text opens the note.
export default function TasksDialog({ notes, onToggle, onOpen, onClose, onError }: {
  notes: NoteNode[];
  onToggle: (task: NoteTask) => Promise<void>;
  onOpen: (task: NoteTask) => void;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const [tasks, setTasks] = useState<NoteTask[] | null>(null);
  const [by, setBy] = useState<TaskGroupBy>("note");
  const [showDone, setShowDone] = useState(false);

  const rescan = () => scanTasks(notes).then(setTasks).catch((e) => onError(String(e)));
  useEffect(() => {
    void rescan();
  }, [notes]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const today = new Date();
  const groups = useMemo(() => groupTasks(tasks ?? [], by, new Date(), showDone), [tasks, by, showDone]);

  async function toggle(t: NoteTask) {
    try {
      await onToggle(t);
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
    await rescan();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal tasks-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Tasks</h3>
          <button className="link" onClick={onClose}>Close</button>
        </div>
        <div className="tasks-controls">
          <label>
            Group by{" "}
            <select value={by} onChange={(e) => setBy(e.target.value as TaskGroupBy)}>
              <option value="note">Note</option>
              <option value="label">Label</option>
              <option value="due">Due date</option>
            </select>
          </label>
          <label>
            <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show completed
          </label>
        </div>
        <div className="tasks-list">
          {tasks === null && <div className="empty">Loading…</div>}
          {tasks !== null && groups.length === 0 && <div className="empty">{showDone ? "No tasks." : "No open tasks."}</div>}
          {groups.map((g) => (
            <div className="tasks-group" key={g.key}>
              <div className="section-title">{g.title}</div>
              {g.tasks.map((t) => (
                <div className="task-row" key={`${t.path}:${t.line}`} style={{ paddingLeft: 6 + t.depth * 16 }}>
                  <input type="checkbox" checked={t.checked} onChange={() => void toggle(t)} />
                  <button className={"task-text" + (t.checked ? " done" : "")} title={t.path} onClick={() => onOpen(t)}>
                    {t.text || "(empty task)"}
                  </button>
                  {t.due && (
                    <span className={"task-due " + dueBucket(t.due, today)}>
                      {formatNoteDate(new Date(+t.due.slice(0, 4), +t.due.slice(5, 7) - 1, +t.due.slice(8, 10)))}
                    </span>
                  )}
                  {by !== "note" && <span className="task-note">{t.noteName}</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
