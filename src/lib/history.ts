// Version history: pure logic. Snapshots of a note live in "<root>/.history/<relative path of the note>/<timestamp>.md".

export const HISTORY = ".history";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

// "2026-12-04T10-15-30.md" (local time; sorts alphabetically = chronologically)
export function snapshotName(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.md`;
}

const NAME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})(?:-\d+)?\.md$/;

// null when the file is not a snapshot
export function parseSnapshotName(name: string): Date | null {
  const m = NAME.exec(name);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  const date = new Date(y, mo - 1, d, h, mi, s);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Snapshot file names, newest first (non-snapshot names dropped).
export function sortSnapshots(names: string[]): string[] {
  return names.filter((n) => NAME.test(n)).sort().reverse();
}

// At most one snapshot per interval. No earlier snapshot = take one.
export function shouldSnapshot(lastMs: number | null, nowMs: number, intervalMs: number): boolean {
  return lastMs === null || nowMs - lastMs >= intervalMs || nowMs < lastMs;
}

// Which snapshots to delete so that only the newest `keep` remain.
export function pruneList(names: string[], keep: number): string[] {
  return sortSnapshots(names).slice(Math.max(1, keep));
}

// "Folder/Note.md" for a path inside root; null when outside.
export function relativeTo(root: string, path: string): string | null {
  const r = root.replace(/\\/g, "/").replace(/\/+$/, "");
  const p = path.replace(/\\/g, "/");
  return p.startsWith(r + "/") ? p.slice(r.length + 1) : null;
}

export type DiffLine = { kind: "same" | "del" | "add"; text: string };

const MAX_CELLS = 4_000_000;

// Line diff from `a` to `b` (LCS). "del" = only in a, "add" = only in b.
export function lineDiff(a: string, b: string): DiffLine[] {
  const x = a === "" ? [] : a.split("\n");
  const y = b === "" ? [] : b.split("\n");
  let start = 0;
  while (start < x.length && start < y.length && x[start] === y[start]) start++;
  let endX = x.length;
  let endY = y.length;
  while (endX > start && endY > start && x[endX - 1] === y[endY - 1]) {
    endX--;
    endY--;
  }
  const out: DiffLine[] = x.slice(0, start).map((text) => ({ kind: "same", text }));
  const mx = x.slice(start, endX);
  const my = y.slice(start, endY);
  const n = mx.length;
  const m = my.length;
  if (n * m > MAX_CELLS) {
    // too big for the table: show it as one replaced block
    for (const text of mx) out.push({ kind: "del", text });
    for (const text of my) out.push({ kind: "add", text });
  } else {
    // lcs[i][j] = LCS length of mx[i..] and my[j..]
    const w = m + 1;
    const lcs = new Uint32Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lcs[i * w + j] = mx[i] === my[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (mx[i] === my[j]) {
        out.push({ kind: "same", text: mx[i] });
        i++;
        j++;
      } else if (lcs[(i + 1) * w + j] >= lcs[i * w + j + 1]) {
        out.push({ kind: "del", text: mx[i++] });
      } else {
        out.push({ kind: "add", text: my[j++] });
      }
    }
    while (i < n) out.push({ kind: "del", text: mx[i++] });
    while (j < m) out.push({ kind: "add", text: my[j++] });
  }
  for (const text of x.slice(endX)) out.push({ kind: "same", text });
  return out;
}
