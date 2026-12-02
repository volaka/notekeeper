import { useEffect, useState } from "react";
import { readFile } from "@tauri-apps/plugin-fs";

// PDF preview inside the app, drawn by the webview's own PDF viewer.
export default function AttachmentViewer({ path, onOpen, onClose }: { path: string; onOpen: () => void; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = path.split(/[\\/]/).pop();

  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    readFile(path)
      .then((bytes) => {
        if (!alive) return;
        made = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: "application/pdf" }));
        setUrl(made);
      })
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [path]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="viewer" onClick={(e) => e.stopPropagation()}>
        <div className="viewer-head">
          <span className="viewer-name" title={path}>{name}</span>
          <button onClick={onOpen}>Open in default app</button>
          <button onClick={onClose} title="Close">✕</button>
        </div>
        {error ? <div className="empty">Could not read the file: {error}</div> : url ? <iframe src={url} title={name} /> : <div className="empty">Loading…</div>}
      </div>
    </div>
  );
}
