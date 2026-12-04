export type Range = { from: number; to: number };

// All places where one of `terms` occurs in `text`, sorted, with overlapping hits merged.
export function findRanges(text: string, terms: string[], caseSensitive: boolean): Range[] {
  const hay = caseSensitive ? text : text.toLowerCase();
  const hits: Range[] = [];
  for (const raw of terms) {
    const t = caseSensitive ? raw : raw.toLowerCase();
    if (!t) continue;
    for (let at = hay.indexOf(t); at >= 0; at = hay.indexOf(t, at + t.length)) hits.push({ from: at, to: at + t.length });
  }
  hits.sort((a, b) => a.from - b.from || b.to - a.to);
  const out: Range[] = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.from < last.to) last.to = Math.max(last.to, h.to);
    else out.push({ ...h });
  }
  return out;
}

// "3/12" for the find bar (0 matches -> "0/0")
export function countLabel(current: number, total: number): string {
  return total === 0 ? "0/0" : `${current + 1}/${total}`;
}

export function stepIndex(current: number, total: number, dir: 1 | -1): number {
  return total === 0 ? 0 : (current + dir + total) % total;
}
