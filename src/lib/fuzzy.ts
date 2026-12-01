// Small fuzzy matcher: the query letters must appear in order. Consecutive letters and
// letters at the start of a word (after / space - _ .) score higher. Returns -1 for no match.
export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  let from = 0;
  let prev = -2;
  let score = 0;
  for (const ch of q) {
    const i = t.indexOf(ch, from);
    if (i < 0) return -1;
    score += 1;
    if (i === prev + 1) score += 3;
    if (i === 0 || "/ -_.".includes(t[i - 1])) score += 4;
    score -= (i - from) * 0.05;
    prev = i;
    from = i + 1;
  }
  return score - t.length * 0.01;
}

export type PathItem<T> = { item: T; name: string; path: string };

// Best matches first. Matching the file name counts more than matching the folder path.
export function fuzzyFilter<T>(query: string, items: PathItem<T>[], limit = 8): T[] {
  const q = query.trim();
  if (!q) return items.slice(0, limit).map((i) => i.item);
  return items
    .map((i) => {
      const byName = fuzzyScore(q, i.name);
      const byPath = fuzzyScore(q, i.path);
      return { item: i.item, score: Math.max(byName >= 0 ? byName + 6 : -1, byPath) };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.item);
}
