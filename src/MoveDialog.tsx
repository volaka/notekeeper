import { FolderIcon } from "./Icons";

export type MoveTarget = { path: string; label: string };

export default function MoveDialog({ name, targets, onPick, onCancel }: {
  name: string;
  targets: MoveTarget[];
  onPick: (path: string) => void;
  onCancel: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Move “{name}” to…</h3>
        <div className="modal-list">
          {targets.length === 0 && <div className="empty">No other folders available.</div>}
          {targets.map((t) => (
            <button key={t.path} onClick={() => onPick(t.path)}>
              <FolderIcon />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <button className="link" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
