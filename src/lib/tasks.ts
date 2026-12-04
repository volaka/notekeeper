// Task list items (`- [ ] text`, `- [x] text`) found in note text, and what the Tasks view does with them.
import { findDates, toIso } from "./dates";

export type Task = {
  line: number; // 0-based line in the note body
  index: number; // position among the note's tasks (the editor shows them in the same order)
  checked: boolean;
  text: string; // without the marker
  depth: number; // 0 = top level; nested tasks are deeper
  due: string | null; // YYYY-MM-DD of the first date in the text
};

export type NoteTask = Task & { path: string; noteName: string; labels: string[] };

const TASK = /^([ \t]*(?:>[ \t]*)*)[-*+][ \t]+\[([ xX])\](?:[ \t]+(.*?))?[ \t]*$/;
const FENCE = /^[ \t]*(```|~~~)/;

export function parseTasks(body: string): Task[] {
  const tasks: Task[] = [];
  const indents: number[] = []; // indentation of the open ancestors
  let fence: string | null = null;
  body.split("\n").forEach((raw, line) => {
    const text = raw.replace(/\r$/, "");
    const f = FENCE.exec(text);
    if (f) {
      if (fence === null) fence = f[1];
      else if (f[1] === fence) fence = null;
      return;
    }
    if (fence !== null) return;
    const m = TASK.exec(text);
    if (!m) return;
    const indent = m[1].replace(/\t/g, "    ").length;
    while (indents.length > 0 && indents[indents.length - 1] >= indent) indents.pop();
    const depth = indents.length;
    indents.push(indent);
    const content = m[3] ?? "";
    const found = findDates(content)[0];
    tasks.push({ line, index: tasks.length, checked: m[2] !== " ", text: content, depth, due: found ? toIso(found.date) : null });
  });
  return tasks;
}

// Flips one line. Null when the line is not a task item.
export function toggleTaskLine(line: string, checked?: boolean): string | null {
  const m = /^([ \t]*(?:>[ \t]*)*[-*+][ \t]+\[)([ xX])(\])/.exec(line);
  if (!m) return null;
  const now = checked ?? m[2] === " ";
  return m[1] + (now ? "x" : " ") + m[3] + line.slice(m[0].length);
}

// Toggles the task on `task.line`, but only if that line still holds the same task (the file may have changed since the scan).
// Null = the line moved or changed: nothing is touched.
export function toggleTaskInBody(body: string, task: Pick<Task, "line" | "text" | "checked">, checked = !task.checked): string | null {
  const lines = body.split("\n");
  const raw = lines[task.line];
  if (raw === undefined) return null;
  const current = parseTasks(raw)[0];
  if (!current || current.text !== task.text || current.checked !== task.checked) return null;
  const next = toggleTaskLine(raw, checked);
  if (next === null) return null;
  lines[task.line] = next;
  return lines.join("\n");
}

export type DueBucket = "overdue" | "today" | "upcoming" | "none";

export function dueBucket(due: string | null, today: Date): DueBucket {
  if (!due) return "none";
  const t = toIso(today);
  return due < t ? "overdue" : due === t ? "today" : "upcoming"; // ISO dates sort as text
}

export type TaskGroupBy = "note" | "label" | "due";
export type TaskGroup = { key: string; title: string; tasks: NoteTask[] };

const DUE_TITLES: Record<DueBucket, string> = { overdue: "Overdue", today: "Today", upcoming: "Upcoming", none: "No date" };
const DUE_ORDER: DueBucket[] = ["overdue", "today", "upcoming", "none"];

const byDue = (a: NoteTask, b: NoteTask) =>
  (a.due ?? "9999-99-99").localeCompare(b.due ?? "9999-99-99") || a.path.localeCompare(b.path) || a.line - b.line;

export function groupTasks(tasks: NoteTask[], by: TaskGroupBy, today: Date, showDone = false): TaskGroup[] {
  const list = showDone ? tasks : tasks.filter((t) => !t.checked);
  const groups = new Map<string, TaskGroup>();
  const add = (key: string, title: string, t: NoteTask) => {
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, title, tasks: [] }));
    g.tasks.push(t);
  };
  if (by === "note") {
    for (const t of list) add(t.path, t.noteName, t);
    return [...groups.values()]
      .sort((a, b) => a.title.localeCompare(b.title) || a.key.localeCompare(b.key))
      .map((g) => ({ ...g, tasks: g.tasks.sort((a, b) => a.line - b.line) }));
  }
  if (by === "label") {
    for (const t of list) {
      if (t.labels.length === 0) add("", "No label", t);
      else for (const l of t.labels) add("label:" + l, l, t);
    }
    return [...groups.values()]
      .sort((a, b) => (a.key === "" ? 1 : b.key === "" ? -1 : a.title.localeCompare(b.title)))
      .map((g) => ({ ...g, tasks: g.tasks.sort(byDue) }));
  }
  for (const t of list) {
    const b = dueBucket(t.due, today);
    add(b, DUE_TITLES[b], t);
  }
  return DUE_ORDER.filter((b) => groups.has(b)).map((b) => {
    const g = groups.get(b)!;
    return { ...g, tasks: g.tasks.sort(byDue) };
  });
}
