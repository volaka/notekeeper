import { describe, expect, it } from "vitest";
import { dueBucket, groupTasks, parseTasks, toggleTaskInBody, toggleTaskLine, type NoteTask } from "./tasks";

const today = new Date(2026, 11, 4);

describe("parseTasks", () => {
  it("finds open and done tasks with line numbers", () => {
    const t = parseTasks("# Title\n\n- [ ] one\n- [x] two\n* [X] three\n+ [ ] four");
    expect(t.map((x) => [x.line, x.checked, x.text])).toEqual([
      [2, false, "one"],
      [3, true, "two"],
      [4, true, "three"],
      [5, false, "four"],
    ]);
    expect(t.map((x) => x.index)).toEqual([0, 1, 2, 3]);
  });
  it("ignores plain list items and malformed boxes", () => {
    expect(parseTasks("- item\n- [] no\n- [y] no\n-[ ] no\n[ ] no\n- [ ]x")).toEqual([]);
  });
  it("ignores tasks in fenced code", () => {
    const t = parseTasks("```\n- [ ] code\n```\n- [ ] real\n~~~\n- [ ] more code\n~~~");
    expect(t.map((x) => x.text)).toEqual(["real"]);
  });
  it("a shorter fence inside a longer kind does not close it", () => {
    expect(parseTasks("~~~\n```\n- [ ] x\n~~~\n- [ ] y").map((x) => x.text)).toEqual(["y"]);
  });
  it("tracks nesting depth", () => {
    const t = parseTasks("- [ ] a\n  - [ ] b\n    - [x] c\n  - [ ] d\n- [ ] e\n\t- [ ] f");
    expect(t.map((x) => x.depth)).toEqual([0, 1, 2, 1, 0, 1]);
  });
  it("nests under a plain list item", () => {
    const t = parseTasks("- plain\n  - [ ] a\n  - [ ] b");
    expect(t.map((x) => x.depth)).toEqual([0, 0]);
  });
  it("handles CRLF", () => {
    const t = parseTasks("- [ ] a\r\n- [x] b\r\n");
    expect(t.map((x) => x.text)).toEqual(["a", "b"]);
  });
  it("accepts an empty task and blockquoted tasks", () => {
    const t = parseTasks("- [ ]\n> - [ ] quoted");
    expect(t.map((x) => x.text)).toEqual(["", "quoted"]);
  });
  it("extracts the first valid date as due", () => {
    const t = parseTasks("- [ ] pay 2026-12-10 or 2026-12-20\n- [ ] bad 2026-02-30\n- [ ] none\n- [ ] file 2026-12-10.txt");
    expect(t.map((x) => x.due)).toEqual(["2026-12-10", null, null, null]);
  });
});

describe("toggleTaskLine", () => {
  it("flips the box and keeps the rest", () => {
    expect(toggleTaskLine("  - [ ] a [x] b")).toBe("  - [x] a [x] b");
    expect(toggleTaskLine("- [X] a")).toBe("- [ ] a");
    expect(toggleTaskLine("> * [ ] a\r")).toBe("> * [x] a\r");
  });
  it("sets an explicit state", () => {
    expect(toggleTaskLine("- [x] a", true)).toBe("- [x] a");
    expect(toggleTaskLine("- [x] a", false)).toBe("- [ ] a");
  });
  it("returns null for non-tasks", () => {
    expect(toggleTaskLine("- a")).toBeNull();
  });
});

describe("toggleTaskInBody", () => {
  const body = "intro\n- [ ] a\r\n  - [x] b\n- [ ] a\n";
  it("rewrites only that line", () => {
    const t = parseTasks(body);
    expect(toggleTaskInBody(body, t[0])).toBe("intro\n- [x] a\r\n  - [x] b\n- [ ] a\n");
    expect(toggleTaskInBody(body, t[1])).toBe("intro\n- [ ] a\r\n  - [ ] b\n- [ ] a\n");
    expect(toggleTaskInBody(body, t[2])).toBe("intro\n- [ ] a\r\n  - [x] b\n- [x] a\n");
  });
  it("refuses when the line changed or moved", () => {
    const t = parseTasks(body);
    expect(toggleTaskInBody("new\n" + body, t[0])).toBeNull();
    expect(toggleTaskInBody(body.replace("- [ ] a\r", "- [x] a\r"), t[0])).toBeNull();
    expect(toggleTaskInBody("x", t[2])).toBeNull();
  });
});

describe("dueBucket", () => {
  it("buckets by day", () => {
    expect(dueBucket("2026-12-03", today)).toBe("overdue");
    expect(dueBucket("2026-12-04", today)).toBe("today");
    expect(dueBucket("2027-01-01", today)).toBe("upcoming");
    expect(dueBucket(null, today)).toBe("none");
  });
});

const nt = (path: string, text: string, o: Partial<NoteTask> = {}): NoteTask => ({
  path,
  noteName: path.replace(/\.md$/, ""),
  labels: [],
  line: 0,
  index: 0,
  checked: false,
  text,
  depth: 0,
  due: null,
  ...o,
});

describe("groupTasks", () => {
  const tasks = [
    nt("b.md", "b1", { line: 3, labels: ["work"] }),
    nt("a.md", "a2", { line: 5, due: "2026-12-04", labels: ["work", "home"] }),
    nt("a.md", "a1", { line: 1, due: "2026-12-01" }),
    nt("a.md", "done", { line: 2, checked: true }),
    nt("c.md", "c1", { due: "2027-01-01" }),
  ];
  it("groups by note and hides done tasks by default", () => {
    const g = groupTasks(tasks, "note", today);
    expect(g.map((x) => x.title)).toEqual(["a", "b", "c"]);
    expect(g[0].tasks.map((t) => t.text)).toEqual(["a1", "a2"]);
  });
  it("shows completed tasks on request", () => {
    const g = groupTasks(tasks, "note", today, true);
    expect(g[0].tasks.map((t) => t.text)).toEqual(["a1", "done", "a2"]);
  });
  it("groups by due date in a fixed order", () => {
    const g = groupTasks(tasks, "due", today);
    expect(g.map((x) => x.title)).toEqual(["Overdue", "Today", "Upcoming", "No date"]);
    expect(g.map((x) => x.tasks.map((t) => t.text))).toEqual([["a1"], ["a2"], ["c1"], ["b1"]]);
  });
  it("omits empty due groups", () => {
    expect(groupTasks([nt("a.md", "x")], "due", today).map((g) => g.title)).toEqual(["No date"]);
  });
  it("groups by label, a task appears under each label, unlabelled last", () => {
    const g = groupTasks(tasks, "label", today);
    expect(g.map((x) => x.title)).toEqual(["home", "work", "No label"]);
    expect(g[1].tasks.map((t) => t.text)).toEqual(["a2", "b1"]);
    expect(g[2].tasks.map((t) => t.text)).toEqual(["a1", "c1"]);
  });
  it("returns nothing for no tasks", () => {
    expect(groupTasks([], "note", today)).toEqual([]);
  });
});
