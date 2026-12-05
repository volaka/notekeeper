import { useEffect, useRef } from "react";
import { NoteIcon } from "./Icons";

const nameOf = (path: string) => (path.split(/[\\/]/).pop() ?? path).replace(/\.md$/i, "");

export default function Tabs({
  tabs,
  active,
  onSelect,
  onClose,
}: {
  tabs: string[];
  active: string | null;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}) {
  const activeEl = useRef<HTMLDivElement>(null);
  useEffect(() => {
    activeEl.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); // no return: newer Chromium gives a promise, React would call it as cleanup
  }, [active, tabs.length]);
  if (tabs.length === 0) return null;
  return (
    <div className="tabbar">
      {tabs.map((p) => (
        <div
          key={p}
          ref={p === active ? activeEl : undefined}
          className={"tab" + (p === active ? " active" : "")}
          title={p}
          onClick={() => p !== active && onSelect(p)}
          onMouseDown={(e) => e.button === 1 && e.preventDefault()}
          onAuxClick={(e) => {
            if (e.button === 1) onClose(p); // middle click closes
          }}
        >
          <NoteIcon />
          <span className="tab-name">{nameOf(p)}</span>
          <button
            className="tab-close"
            title="Close tab"
            onClick={(e) => {
              e.stopPropagation();
              onClose(p);
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
