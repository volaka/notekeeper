// Hands the words of the sidebar search to the editor of the note that was just opened from the results.
type Pending = { path: string; terms: string[]; at: number };
type Listener = (path: string, terms: string[]) => boolean;

let pending: Pending | null = null;
const listeners = new Set<Listener>();
const MAX_AGE_MS = 10_000; // the note must open within this time, or the request is stale

// Called by the sidebar when a result is clicked. If that note's editor is already open it is used right away.
export function requestHighlight(path: string, terms: string[]) {
  pending = terms.length > 0 ? { path, terms, at: Date.now() } : null;
  if (!pending) return;
  for (const l of listeners) if (l(path, terms)) pending = null;
}

// Called by an editor when it opens: the terms meant for this note, once.
export function takeHighlight(path: string): string[] | null {
  const p = pending;
  if (!p || p.path !== path || Date.now() - p.at > MAX_AGE_MS) return null;
  pending = null;
  return p.terms;
}

export function onHighlightRequest(l: Listener): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
