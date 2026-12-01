import { useEffect } from "react";

export type MenuItem = { label: string; onClick: () => void; danger?: boolean };

export default function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  useEffect(() => {
    const close = () => onClose();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("click", close);
    // capture phase: closes the old menu before the new one opens (the later state update wins)
    window.addEventListener("contextmenu", close, true);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close, true);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  return (
    <div className="ctx" style={{ left: x, top: y }} onContextMenu={(e) => e.preventDefault()}>
      {items.map((it) => (
        <button key={it.label} className={it.danger ? "danger" : ""} onClick={it.onClick}>
          {it.label}
        </button>
      ))}
    </div>
  );
}
