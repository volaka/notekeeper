import { useEffect, useMemo, useState } from "react";
import { readTextFile } from "@tauri-apps/plugin-fs";
import { lineDiff, parseSnapshotName } from "./lib/history";
import { listSnapshots, readSnapshot } from "./lib/historyStore";

const prettyDate = (name: string) => {
  const d = parseSnapshotName(name);
  return d ? d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : name;
};

export default function HistoryDialog({ root, path, onClose, onRestore, onError }: {
  root: string;
  path: string;
  onClose: () => void;
  onRestore: (text: string) => void;
  onError: (message: string) => void;
}) {
  const [names, setNames] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [current, setCurrent] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setCurrent(await readTextFile(path));
        const list = await listSnapshots(root, path);
        setNames(list);
        setPicked(list[0] ?? null);
      } catch (e) {
        setNames([]);
        onError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  useEffect(() => {
    setSnapshot(null);
    if (!picked) return;
    let stale = false;
    readSnapshot(root, path, picked)
      .then((t) => !stale && setSnapshot(t))
      .catch((e) => onError(e instanceof Error ? e.message : String(e)));
    return () => {
      stale = true;
    };
  }, [picked]);

  const diff = useMemo(() => (snapshot === null ? null : lineDiff(snapshot, current)), [snapshot, current]);
  const identical = diff !== null && diff.every((l) => l.kind === "same");
  const title = (path.split(/[\\/]/).pop() ?? path).replace(/\.md$/i, "");

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal history" onClick={(e) => e.stopPropagation()}>
        <h3>History of “{title}”</h3>
        {names === null && <div className="empty">Loading…</div>}
        {names?.length === 0 && <div className="empty">No earlier versions yet. They are kept while you edit.</div>}
        {!!names?.length && (
          <div className="history-body">
            <div className="history-list">
              {names.map((n) => (
                <button key={n} className={"history-item" + (n === picked ? " on" : "")} onClick={() => setPicked(n)}>
                  {prettyDate(n)}
                </button>
              ))}
            </div>
            <div className="history-diff">
              {diff === null && <div className="empty">Loading…</div>}
              {identical && <div className="empty">Same as the current note.</div>}
              {diff && !identical && diff.map((l, i) => (
                <div key={i} className={"diff-line " + l.kind}>
                  {l.kind === "add" ? "+ " : l.kind === "del" ? "- " : "  "}
                  {l.text}
                </div>
              ))}
            </div>
          </div>
        )}
        <p className="hint">Red lines (−) are only in the selected version, green lines (+) only in the current note.</p>
        <div className="modal-actions">
          <button disabled={snapshot === null} onClick={() => snapshot !== null && onRestore(snapshot)}>Restore this version</button>
          <button className="link" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
