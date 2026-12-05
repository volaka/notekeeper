import { useEffect, useMemo, useRef, useState } from "react";
import { fuzzyFilter } from "./lib/fuzzy";
import type { NoteNode } from "./lib/labels";
import { NoteIcon } from "./Icons";

// ⌘O / ⌘P: jump to a note by (fuzzy) name or path. Searches names only, never the content.
export default function QuickSwitcher({
  notes,
  root,
  current,
  onPick,
  onClose,
}: {
  notes: NoteNode[];
  root: string;
  current: string | null;
  onPick: (path: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const activeEl = useRef<HTMLDivElement>(null);

  const all = useMemo(
    () =>
      [...notes]
        .filter((n) => n.path !== current)
        .sort((a, b) => b.mtime - a.mtime) // no query yet: most recently changed first
        .map((n) => {
          const rel = n.path.slice(root.length + 1).replace(/\.md$/i, "");
          const cut = rel.lastIndexOf("/");
          return { item: { path: n.path, name: n.name, folder: cut < 0 ? "" : rel.slice(0, cut) }, name: n.name, path: rel };
        }),
    [notes, root, current]
  );
  const items = useMemo(() => fuzzyFilter(query, all, 10), [query, all]);
  const at = Math.min(index, Math.max(0, items.length - 1));

  useEffect(() => setIndex(0), [query]);
  useEffect(() => {
    activeEl.current?.scrollIntoView({ block: "nearest" }); // no return: newer Chromium gives a promise, React would call it as cleanup
  }, [at]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) setIndex((at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (e.key === "Enter" && items[at]) {
      e.preventDefault();
      onPick(items[at].path);
    }
  }

  return (
    <div className="modal-backdrop switcher-backdrop" onClick={onClose}>
      <div className="switcher" onClick={(e) => e.stopPropagation()}>
        <input autoFocus value={query} placeholder="Go to note…" onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown} />
        <div className="switcher-list">
          {items.length === 0 && <div className="picker-empty">No notes match.</div>}
          {items.map((it, i) => (
            <div
              key={it.path}
              ref={i === at ? activeEl : undefined}
              className={"picker-item" + (i === at ? " active" : "")}
              onMouseEnter={() => setIndex(i)}
              onClick={() => onPick(it.path)}
            >
              <NoteIcon />
              <span className="picker-name">{it.name}</span>
              {it.folder && <span className="picker-folder">{it.folder}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
