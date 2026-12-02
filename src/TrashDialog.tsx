import { useEffect, useState } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { emptyTrash, listTrash, purgeEntry, restoreEntry, type TrashItem } from "./lib/fsops";

export default function TrashDialog({ root, onClose, onChanged, onError }: {
  root: string;
  onClose: () => void;
  onChanged: () => void; // something was restored: the tree must be reloaded
  onError: (message: string) => void;
}) {
  const [items, setItems] = useState<TrashItem[] | null>(null);

  const reload = () => listTrash(root).then(setItems).catch((e) => onError(String(e)));
  useEffect(() => {
    void reload();
  }, []);

  async function run(fn: () => Promise<void>, changesTree = false) {
    try {
      await fn();
      await reload();
      if (changesTree) onChanged();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Trash</h3>
        <div className="modal-list">
          {items === null && <div className="empty">Loading…</div>}
          {items?.length === 0 && <div className="empty">The trash is empty.</div>}
          {items?.map((it) => (
            <div className="trash-row" key={it.path}>
              <span className="trash-name">{it.kind === "folder" ? "▸ " : ""}{it.name}</span>
              <button onClick={() => run(() => restoreEntry(root, it), true)}>Restore</button>
              <button
                className="danger"
                onClick={() =>
                  run(async () => {
                    if (await ask(`Permanently delete “${it.name}”? This can't be undone.`, { title: "Delete forever", kind: "warning" })) {
                      await purgeEntry(it);
                    }
                  })
                }
              >
                Delete
              </button>
            </div>
          ))}
        </div>
        <p className="hint">Restored items go to the top level of your notes folder. Links to a trashed note stop working and are not repaired on restore.</p>
        <div className="modal-actions">
          {!!items?.length && (
            <button
              className="danger"
              onClick={() =>
                run(async () => {
                  if (await ask("Permanently delete everything in the trash? This can't be undone.", { title: "Empty trash", kind: "warning" })) {
                    await emptyTrash(root);
                  }
                })
              }
            >
              Empty trash
            </button>
          )}
          <button className="link" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
