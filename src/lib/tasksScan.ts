import { mtimeOf, readNote, writeNote } from "./notes";
import type { NoteNode } from "./labels";
import { parseTasks, toggleTaskInBody, type NoteTask, type Task } from "./tasks";

// Tasks of each note, remembered until the file's modified time changes.
const cache = new Map<string, { mtime: number; tasks: Task[] }>();

const hidden = (path: string) => /(^|[\\/])\.[^\\/]/.test(path); // .trash and other dot-folders

export async function scanTasks(notes: NoteNode[]): Promise<NoteTask[]> {
  const per = await Promise.all(
    notes.filter((n) => !hidden(n.path)).map(async (n) => {
      try {
        const mtime = (await mtimeOf(n.path)) ?? 0;
        let hit = cache.get(n.path);
        if (!hit || mtime === 0 || hit.mtime !== mtime) {
          hit = { mtime, tasks: parseTasks((await readNote(n.path)).body) };
          cache.set(n.path, hit);
        }
        return hit.tasks.map((t): NoteTask => ({ ...t, path: n.path, noteName: n.name, labels: n.labels }));
      } catch {
        return []; // unreadable note
      }
    })
  );
  return per.flat();
}

// Rewrites just the task's line. False = the note no longer has that task on that line (nothing was written).
export async function toggleTaskInFile(task: NoteTask): Promise<boolean> {
  const note = await readNote(task.path);
  const body = toggleTaskInBody(note.body, task);
  if (body === null) return false;
  await writeNote(task.path, { frontmatter: note.frontmatter, body });
  return true;
}
