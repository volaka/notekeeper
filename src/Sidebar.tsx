import { useState } from "react";
import type { TreeNode } from "./lib/notes";

type Props = {
  tree: TreeNode[];
  selected: string | null;
  onSelect: (path: string) => void;
  onNewNote: () => void;
  onChangeFolder: () => void;
  rootName: string;
};

function Node({ node, selected, onSelect }: { node: TreeNode; selected: string | null; onSelect: (p: string) => void }) {
  const [open, setOpen] = useState(true);
  if (node.kind === "note") {
    return (
      <div className={"tree-item note" + (selected === node.path ? " selected" : "")} onClick={() => onSelect(node.path)}>
        {node.name}
      </div>
    );
  }
  return (
    <div>
      <div className="tree-item folder" onClick={() => setOpen(!open)}>
        <span className="chev">{open ? "▾" : "▸"}</span> {node.name}
      </div>
      {open && (
        <div className="tree-children">
          {node.children.map((c) => <Node key={c.path} node={c} selected={selected} onSelect={onSelect} />)}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ tree, selected, onSelect, onNewNote, onChangeFolder, rootName }: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <span className="root-name" title={rootName}>{rootName}</span>
        <button onClick={onNewNote} title="New note">＋</button>
      </div>
      <div className="tree">
        {tree.length === 0 && <div className="empty">No notes yet. Click ＋ to create one.</div>}
        {tree.map((n) => <Node key={n.path} node={n} selected={selected} onSelect={onSelect} />)}
      </div>
      <button className="link" onClick={onChangeFolder}>Change folder</button>
    </aside>
  );
}
