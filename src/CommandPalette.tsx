import { useEffect, useMemo, useRef, useState } from "react";
import { availableCommands, formatShortcut, pushRecent, rankCommands } from "./lib/commandRank";
import { listCommands, type Command } from "./lib/commands";

const KEY = "notekeeper.recentCommands";
const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

function loadRecents(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// Cmd/Ctrl+Shift+P: run any registered command (see lib/commands.ts). Looks like the quick switcher.
export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const activeEl = useRef<HTMLDivElement>(null);
  const recents = useMemo(loadRecents, []);
  const all = useMemo(() => availableCommands(listCommands()), []); // `when` is checked once, when the palette opens
  const items = useMemo(() => rankCommands(all, query, recents), [all, query, recents]);
  const at = Math.min(index, Math.max(0, items.length - 1));

  useEffect(() => setIndex(0), [query]);
  useEffect(() => {
    activeEl.current?.scrollIntoView({ block: "nearest" }); // no return: newer Chromium gives a promise, React would call it as cleanup
  }, [at]);

  function run(cmd: Command) {
    try {
      localStorage.setItem(KEY, JSON.stringify(pushRecent(recents, cmd.id)));
    } catch {
      /* not remembered */
    }
    onClose();
    window.setTimeout(() => cmd.run(), 0); // after the palette is gone, so focus and dialogs behave
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) setIndex((at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (e.key === "Enter" && items[at]) {
      e.preventDefault();
      run(items[at]);
    }
  }

  return (
    <div className="modal-backdrop switcher-backdrop" onClick={onClose}>
      <div className="switcher" onClick={(e) => e.stopPropagation()}>
        <input autoFocus value={query} placeholder="Run a command…" onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown} />
        <div className="switcher-list">
          {items.length === 0 && <div className="picker-empty">No commands match.</div>}
          {items.map((c, i) => (
            <div
              key={c.id}
              ref={i === at ? activeEl : undefined}
              className={"picker-item" + (i === at ? " active" : "")}
              onMouseEnter={() => setIndex(i)}
              onClick={() => run(c)}
            >
              <span className="picker-name">{c.title}</span>
              {c.shortcut && <span className="picker-folder">{formatShortcut(c.shortcut, mac)}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
