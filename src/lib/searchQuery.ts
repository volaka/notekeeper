// Sidebar search syntax:  word  "exact phrase"  -excluded  -"excluded phrase"  label:x  folder:x  label:"two words"
// Plain words and phrases are ANDed. Everything is case-insensitive.
export type ParsedQuery = {
  terms: string[]; // words and phrases that must appear (title, labels or text)
  excluded: string[]; // words and phrases that must not appear
  labels: string[]; // the note must have this label (or a sub-label of it)
  folders: string[]; // the note's folder path must start with this
};

export function parseQuery(raw: string): ParsedQuery {
  const q: ParsedQuery = { terms: [], excluded: [], labels: [], folders: [] };
  let i = 0;
  const n = raw.length;
  const isSpace = (c: string) => /\s/.test(c);

  // reads a quoted string (the opening quote is at i) or a bare word
  const readValue = (): string => {
    if (raw[i] === '"') {
      const end = raw.indexOf('"', i + 1);
      const value = end < 0 ? raw.slice(i + 1) : raw.slice(i + 1, end);
      i = end < 0 ? n : end + 1;
      return value;
    }
    const start = i;
    while (i < n && !isSpace(raw[i])) i++;
    return raw.slice(start, i);
  };

  while (i < n) {
    if (isSpace(raw[i])) {
      i++;
      continue;
    }
    let negative = false;
    if (raw[i] === "-" && i + 1 < n && !isSpace(raw[i + 1])) {
      negative = true;
      i++;
    }
    const key = negative ? null : /^(label|folder):/i.exec(raw.slice(i));
    if (key) {
      i += key[0].length;
      const value = readValue().trim().toLowerCase();
      if (key[1].toLowerCase() === "label") {
        const l = value.replace(/^#/, "");
        if (l) q.labels.push(l);
      } else {
        const f = value.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
        if (f) q.folders.push(f);
      }
      continue;
    }
    const word = readValue().trim().toLowerCase();
    if (!word) continue;
    (negative ? q.excluded : q.terms).push(word);
  }
  return q;
}

export function isEmptyQuery(q: ParsedQuery): boolean {
  return q.terms.length + q.excluded.length + q.labels.length + q.folders.length === 0;
}

export type NoteFacts = { name: string; labels: string[]; folder: string; body: string };

function hasLabel(labels: string[], wanted: string): boolean {
  return labels.some((l) => {
    const x = l.toLowerCase();
    return x === wanted || x.startsWith(wanted + "/");
  });
}

export function noteMatches(q: ParsedQuery, note: NoteFacts): boolean {
  const folder = note.folder.replace(/\\/g, "/").toLowerCase();
  if (!q.folders.every((f) => folder.startsWith(f))) return false;
  if (!q.labels.every((l) => hasLabel(note.labels, l))) return false;
  const haystack = (note.name + "\n" + note.labels.join(" ") + "\n" + note.body).toLowerCase();
  if (!q.terms.every((t) => haystack.includes(t))) return false;
  return !q.excluded.some((t) => haystack.includes(t));
}
