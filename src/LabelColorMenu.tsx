import { useEffect } from "react";
import { LABEL_COLORS, type LabelColors } from "./lib/labelColors";

// Small popup to rename a label or choose its color (right-click on a label).
export default function LabelColorMenu({
  label,
  x,
  y,
  colors,
  onPick,
  onRename,
  onClose,
}: {
  label: string;
  x: number;
  y: number;
  colors: LabelColors;
  onPick: (color: string | null) => void;
  onRename: (name: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const close = (e: Event) => !(e.target as HTMLElement).closest(".label-colors") && onClose();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", close);
    window.addEventListener("contextmenu", close, true);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("contextmenu", close, true);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const own = colors[label];
  return (
    <div className="label-colors" style={{ left: Math.min(x, window.innerWidth - 230), top: Math.min(y, window.innerHeight - 180) }} onContextMenu={(e) => e.preventDefault()}>
      <input
        key={label}
        className="rename"
        autoFocus
        defaultValue={label}
        title="Press Enter to rename. Use / for sub-labels."
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => e.key === "Enter" && onRename(e.currentTarget.value)}
      />
      <div className="swatches">
        {LABEL_COLORS.map((c) => (
          <button
            key={c.id}
            className={"swatch" + (own === c.id ? " on" : "")}
            style={{ background: `rgb(${c.rgb})` }}
            title={c.name}
            onClick={() => onPick(c.id)}
          />
        ))}
      </div>
      <button className="label-colors-reset" disabled={!own} onClick={() => onPick(null)}>
        Default color
      </button>
    </div>
  );
}
