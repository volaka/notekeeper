import { mtimeOf, readNote } from "./notes";
import { flattenNotes, matchesLabel, type NoteNode } from "./labels";
import type { TreeNode } from "./notes";
import { isEmptyQuery, noteMatches, parseQuery } from "./searchQuery";

// Text of each note, remembered until the file's modified time changes (so a second search doesn't re-read everything).
const bodies = new Map<string, { mtime: number; body: string }>();

async function bodyOf(path: string): Promise<string> {
  const mtime = (await mtimeOf(path)) ?? 0; // from the disk now: the tree's copy can be older than the last save
  const cached = bodies.get(path);
  if (cached && mtime !== 0 && cached.mtime === mtime) return cached.body;
  const body = (await readNote(path)).body;
  bodies.set(path, { mtime, body });
  return body;
}

export type SearchResult = { note: NoteNode; snippet: string };

// Syntax: see parseQuery (phrases, label:, folder:, -exclusions). `rootPath` is needed for folder: filters.
export async function searchNotes(tree: TreeNode[], query: string, labelFilter: string | null, rootPath = ""): Promise<SearchResult[]> {
  const q = parseQuery(query);
  if (isEmptyQuery(q)) return [];
  const needsBody = q.terms.length > 0 || q.excluded.length > 0;

  const candidates = flattenNotes(tree).filter((n) => !labelFilter || matchesLabel(n.labels, labelFilter));

  const found = await Promise.all(
    candidates.map(async (note) => {
      let body = "";
      if (needsBody) {
        try {
          body = await bodyOf(note.path);
        } catch {
          // unreadable note: it can still match by title or label
        }
      }
      const rel = rootPath ? note.path.slice(rootPath.length + 1) : "";
      const folder = rel.replace(/\\/g, "/").split("/").slice(0, -1).join("/");
      if (!noteMatches(q, { name: note.name, labels: note.labels, folder, body })) return null;
      const titleHit = q.terms.some((t) => note.name.toLowerCase().includes(t));
      return { note, snippet: makeSnippet(body, q.terms), titleHit };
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
