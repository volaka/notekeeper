import { useEffect } from "react";
import { LABEL_COLORS, type LabelColors } from "./lib/labelColors";

// Small popup to choose the color of a label (right-click on a label).
export default function LabelColorMenu({
  label,
  x,
  y,
  colors,
  onPick,
  onClose,
}: {
  label: string;
  x: number;
  y: number;
  colors: LabelColors;
  onPick: (color: string | null) => void;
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
    <div className="label-colors" style={{ left: Math.min(x, window.innerWidth - 230), top: Math.min(y, window.innerHeight - 130) }} onContextMenu={(e) => e.preventDefault()}>
      <div className="label-colors-title"># {label}</div>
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
