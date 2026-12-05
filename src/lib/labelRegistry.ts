// Labels are referenced by ID. A note's frontmatter holds IDs; labels.json says what each ID means.
// A value that is not an ID (typed by hand, or from before the conversion) is read as the label's name.
export type Label = { name: string; color?: string; parent?: string };
export type Registry = Record<string, Label>; // ID -> label

const ID = /^lbl_[0-9a-f]{8}$/;
export const isLabelId = (ref: string) => ID.test(ref);

// "work/api" from the ID of "api". "" when the ID is unknown.
export function fullName(reg: Registry, id: string): string {
  const parts: string[] = [];
  const seen = new Set<string>(); // a hand-edited file could make two labels each other's parent
  for (let cur: string | undefined = id; cur && reg[cur] && !seen.has(cur); cur = reg[cur].parent) {
    seen.add(cur);
    parts.unshift(reg[cur].name);
  }
  return parts.join("/");
}

// What to show for one frontmatter value. "" = unknown ID: hidden, but kept in the note.
export const displayName = (reg: Registry, ref: string) => (isLabelId(ref) ? fullName(reg, ref) : ref);

export const displayNames = (reg: Registry, refs: string[]) => [...new Set(refs.map((r) => displayName(reg, r)).filter(Boolean))];

export const findId = (reg: Registry, path: string) => Object.keys(reg).find((id) => fullName(reg, id) === path);

function newId(reg: Registry): string {
  for (;;) {
    const id = "lbl_" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("");
    if (!reg[id]) return id;
  }
}

// ID of the label at `path`, creating it (and its parents) when missing.
export function ensureLabel(reg: Registry, path: string): { reg: Registry; id: string } {
  const found = findId(reg, path);
  if (found) return { reg, id: found };
  const cut = path.lastIndexOf("/");
  let parent: string | undefined;
  if (cut >= 0) ({ reg, id: parent } = ensureLabel(reg, path.slice(0, cut)));
  const id = newId(reg);
  return { reg: { ...reg, [id]: { name: path.slice(cut + 1), ...(parent ? { parent } : {}) } }, id };
}

// Renames and/or moves a label. Sub-labels and colors follow, because they point at the ID.
export function renameLabel(reg: Registry, from: string, to: string): Registry {
  if (from === to) return reg;
  const existing = ensureLabel(reg, from);
  const id = existing.id;
  let next = existing.reg;
  if (to.startsWith(from + "/")) throw new Error("A label can't be moved under itself.");
  if (findId(next, to)) throw new Error(`A label named “${to}” already exists.`);
  const cut = to.lastIndexOf("/");
  let parent: string | undefined;
  if (cut >= 0) ({ reg: next, id: parent } = ensureLabel(next, to.slice(0, cut)));
  const label: Label = { ...next[id], name: to.slice(cut + 1) };
  if (parent) label.parent = parent;
  else delete label.parent;
  return { ...next, [id]: label };
}

export function setLabelColor(reg: Registry, path: string, color: string | null): Registry {
  const { reg: next, id } = ensureLabel(reg, path);
  const label = { ...next[id] };
  if (color) label.color = color;
  else delete label.color;
  return { ...next, [id]: label };
}

// full name -> color, the shape the UI draws with
export function colorsOf(reg: Registry): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, l] of Object.entries(reg)) if (l.color) out[fullName(reg, id)] = l.color;
  return out;
}

// Format 1 carries no number, so that 0.2.0 and earlier keep reading the file. A later format adds
// a top-level "formatVersion".
export const LABELS_FORMAT = 1;

// Throws on anything that is not a labels file, so a damaged or newer one is never overwritten.
export function parseRegistry(text: string): Registry {
  let raw: unknown = JSON.parse(text);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("not a list of labels");
  if ("formatVersion" in raw) {
    const { formatVersion, ...labels } = raw as Record<string, unknown>;
    if (formatVersion !== LABELS_FORMAT) throw new Error("it was written by a newer Notekeeper; update this one");
    raw = labels;
  }
  for (const v of Object.values(raw as object)) {
    if (!v || typeof v !== "object" || typeof (v as Label).name !== "string") throw new Error("a label has no name");
  }
  return raw as Registry;
}
