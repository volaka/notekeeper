import { useEffect, useRef } from "react";
import { NoteIcon } from "./Icons";

export type PickerItem = { path: string; name: string; folder: string };

export default function NotePicker({
  items,
  index,
  x,
  y,
  onPick,
  onHover,
}: {
  items: PickerItem[];
  index: number;
  x: number;
  y: number;
  onPick: (item: PickerItem) => void;
  onHover: (i: number) => void;
}) {
  const active = useRef<HTMLDivElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" }); // no return: newer Chromium gives a promise, React would call it as cleanup
  }, [index]);
  // keep the popup inside the window
  const left = Math.min(x, window.innerWidth - 340);
  const flip = y + 280 > window.innerHeight;
  return (
    <div className="picker" style={{ left, ...(flip ? { bottom: window.innerHeight - y + 24 } : { top: y + 6 }) }} onMouseDown={(e) => e.preventDefault()}>
      {items.length === 0 && <div className="picker-empty">No notes match.</div>}
      {items.map((it, i) => (
        <div
          key={it.path}
          ref={i === index ? active : undefined}
          className={"picker-item" + (i === index ? " active" : "")}
          onMouseEnter={() => onHover(i)}
          onClick={() => onPick(it)}
        >
          <NoteIcon />
          <span className="picker-name">{it.name}</span>
          {it.folder && <span className="picker-folder">{it.folder}</span>}
        </div>
      ))}
    </div>
  );
}
