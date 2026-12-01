import { useEffect } from "react";

export type PreviewData = { title: string; fullPath: string; text: string | null; missing: boolean };

// Small card shown when a note link is clicked: a short preview and the full path.
export default function NotePreview({
  data,
  x,
  y,
  onOpen,
  onClose,
}: {
  data: PreviewData;
  x: number;
  y: number;
  onOpen: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      // a click on a note link is handled by the editor (second click opens the note)
      if (!t.closest(".preview") && !t.closest('a[href$=".md"]')) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const left = Math.max(8, Math.min(x, window.innerWidth - 380));
  const flip = y + 260 > window.innerHeight;
  return (
    <div className="preview" style={{ left, ...(flip ? { bottom: window.innerHeight - y + 28 } : { top: y + 6 }) }}>
      <div className="preview-head">
        <span className="preview-title">{data.title}</span>
        {!data.missing && (
          <button className="preview-open" title="Open note" onClick={onOpen}>
            ↗
          </button>
        )}
      </div>
      <div className="preview-path" title={data.fullPath}>{data.fullPath}</div>
      <div className="preview-body">
        {data.missing ? "This note does not exist." : data.text === null ? "Loading…" : data.text || "(empty note)"}
      </div>
    </div>
  );
}
