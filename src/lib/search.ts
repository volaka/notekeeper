import { readNote } from "./notes";
import { flattenNotes, matchesLabel, type NoteNode } from "./labels";
import type { TreeNode } from "./notes";

export type SearchResult = { note: NoteNode; snippet: string };

// Words are ANDed, case-insensitive; matches title, labels and content.
export async function searchNotes(tree: TreeNode[], query: string, labelFilter: string | null): Promise<SearchResult[]> {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const candidates = flattenNotes(tree).filter((n) => !labelFilter || matchesLabel(n.labels, labelFilter));

  const found = await Promise.all(
    candidates.map(async (note) => {
      let body = "";
      try {
        body = (await readNote(note.path)).body;
      } catch {
        // unreadable note: it can still match by title or label
      }
      const meta = (note.name + " " + note.labels.join(" ")).toLowerCase();
      const text = body.toLowerCase();
      if (!terms.every((t) => meta.includes(t) || text.includes(t))) return null;
      const titleHit = terms.some((t) => note.name.toLowerCase().includes(t));
      return { note, snippet: makeSnippet(body, terms), titleHit };
    })
  );

  return found
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => Number(b.titleHit) - Number(a.titleHit) || a.note.name.localeCompare(b.note.name))
    .map(({ note, snippet }) => ({ note, snippet }));
}

function makeSnippet(body: string, terms: string[]): string {
  const lower = body.toLowerCase();
  const hits = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0);
  if (hits.length === 0) return "";
  const at = Math.min(...hits);
  const start = Math.max(0, at - 30);
  const raw = body.slice(start, at + 90).replace(/[#*_`>]+/g, "").replace(/\s+/g, " ").trim();
  return (start > 0 ? "…" : "") + raw + (at + 90 < body.length ? "…" : "");
}
