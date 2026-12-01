import { useEffect, useMemo, useRef, useState } from "react";
import type { TreeNode } from "./lib/notes";
import { isInside } from "./lib/fsops";
import { buildLabelTree, collectLabels, flattenNotes, matchesLabel, type LabelNode } from "./lib/labels";
import ContextMenu, { type MenuItem } from "./ContextMenu";
import MoveDialog, { type MoveTarget } from "./MoveDialog";

type Props = {
  tree: TreeNode[];
  rootPath: string;
  selected: string | null;
  renamingPath: string | null;
  onSelect: (path: string) => void;
  onNewNote: (dir: string) => void;
  onNewFolder: (dir: string) => void;
  onRenameStart: (path: string) => void;
  onRenameCommit: (node: TreeNode, name: string) => void;
  onRenameCancel: () => void;
  onMove: (node: TreeNode, destDir: string) => void;
  onDelete: (node: TreeNode) => void;
  onChangeFolder: () => void;
};

function RenameInput({ initial, onCommit, onCancel }: { initial: string; onCommit: (v: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false); // Enter and blur must not both commit
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (ok: boolean, value: string) => {
    if (done.current) return;
    done.current = true;
    if (ok) onCommit(value);
    else onCancel();
  };
  return (
    <input
      ref={ref}
      className="rename"
      defaultValue={initial}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(true, e.currentTarget.value);
        if (e.key === "Escape") finish(false, "");
      }}
      onBlur={(e) => finish(true, e.currentTarget.value)}
    />
  );
}

type NodeProps = {
  node: TreeNode;
  p: Props;
  onMenu: (e: React.MouseEvent, node: TreeNode) => void;
};

function NodeView({ node, p, onMenu }: NodeProps) {
  const [open, setOpen] = useState(true);
  const renaming = p.renamingPath === node.path;

  // a new note/folder is created inside a collapsed folder: open it so the name field is visible
  useEffect(() => {
    if (node.kind === "folder" && p.renamingPath && p.renamingPath !== node.path && isInside(p.renamingPath, node.path)) {
      setOpen(true);
    }
  }, [p.renamingPath]);

  const label = renaming ? (
    <RenameInput initial={node.name} onCommit={(v) => p.onRenameCommit(node, v)} onCancel={p.onRenameCancel} />
  ) : (
    node.name
  );

  if (node.kind === "note") {
    return (
      <div
        className={"tree-item note" + (p.selected === node.path ? " selected" : "")}
        onClick={() => !renaming && p.selected !== node.path && p.onSelect(node.path)}
        onDoubleClick={() => p.onRenameStart(node.path)}
        onContextMenu={(e) => onMenu(e, node)}
      >
        {label}
      </div>
    );
  }
  return (
    <div>
      <div
        className="tree-item folder"
        onClick={() => !renaming && setOpen(!open)}
        onDoubleClick={() => p.onRenameStart(node.path)}
        onContextMenu={(e) => onMenu(e, node)}
      >
        <span className="chev">{open ? "▾" : "▸"}</span>
        <span className="name">{label}</span>
      </div>
      {open && (
        <div className="tree-children">
          {node.children.map((c) => (
            <NodeView key={c.path} node={c} p={p} onMenu={onMenu} />
          ))}
        </div>
      )}
    </div>
  );
}

function LabelView({ node, active, onPick }: { node: LabelNode; active: string | null; onPick: (full: string) => void }) {
  return (
    <div>
      <div className={"tree-item label" + (active === node.full ? " selected" : "")} onClick={() => onPick(node.full)}>
        # {node.name}
      </div>
      {node.children.length > 0 && (
        <div className="tree-children">
          {node.children.map((c) => (
            <LabelView key={c.full} node={c} active={active} onPick={onPick} />
          ))}
        </div>
      )}
    </div>
  );
}

function folderTargets(nodes: TreeNode[], rootPath: string): MoveTarget[] {
  return nodes.flatMap((n) =>
    n.kind === "folder"
      ? [{ path: n.path, label: n.path.slice(rootPath.length + 1) }, ...folderTargets(n.children, rootPath)]
      : []
  );
}

export default function Sidebar(p: Props) {
  const [menu, setMenu] = useState<{ x: number; y: number; node: TreeNode | null } | null>(null);
  const [moving, setMoving] = useState<TreeNode | null>(null);
  const [labelFilter, setLabelFilter] = useState<string | null>(null);

  const rootName = p.rootPath.split(/[\\/]/).filter(Boolean).pop() ?? p.rootPath;
  const labels = useMemo(() => collectLabels(p.tree), [p.tree]);
  const labelTree = useMemo(() => buildLabelTree(labels), [labels]);
  const filtered = useMemo(
    () => (labelFilter ? flattenNotes(p.tree).filter((n) => matchesLabel(n.labels, labelFilter)) : []),
    [p.tree, labelFilter]
  );

  // a label that no note has anymore can't stay selected
  useEffect(() => {
    if (labelFilter && !labels.some((l) => l === labelFilter || l.startsWith(labelFilter + "/"))) setLabelFilter(null);
  }, [labels, labelFilter]);

  function openMenu(e: React.MouseEvent, node: TreeNode | null) {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY, node });
  }

  function menuItems(node: TreeNode | null): MenuItem[] {
    if (!node) {
      return [
        { label: "New note", onClick: () => p.onNewNote(p.rootPath) },
        { label: "New folder", onClick: () => p.onNewFolder(p.rootPath) },
      ];
    }
    const common: MenuItem[] = [
      { label: "Rename", onClick: () => p.onRenameStart(node.path) },
      { label: "Move to…", onClick: () => setMoving(node) },
      { label: "Delete", danger: true, onClick: () => p.onDelete(node) },
    ];
    return node.kind === "folder"
      ? [
          { label: "New note here", onClick: () => p.onNewNote(node.path) },
          { label: "New folder here", onClick: () => p.onNewFolder(node.path) },
          ...common,
        ]
      : common;
  }

  function movePicks(node: TreeNode): MoveTarget[] {
    const parent = node.path.replace(/[\\/][^\\/]*$/, "");
    const all: MoveTarget[] = [{ path: p.rootPath, label: `${rootName} (top level)` }, ...folderTargets(p.tree, p.rootPath)];
    return all.filter((t) => t.path !== parent && !isInside(t.path, node.path));
  }

  return (
    <aside className="sidebar" onContextMenu={(e) => openMenu(e, null)}>
      <div className="sidebar-head">
        <span className="root-name" title={p.rootPath}>{rootName}</span>
        <div className="head-actions">
          <button onClick={() => p.onNewNote(p.rootPath)} title="New note">＋ Note</button>
          <button onClick={() => p.onNewFolder(p.rootPath)} title="New folder">＋ Folder</button>
        </div>
      </div>

      <div className="tree">
        {labelFilter ? (
          <>
            <div className="filter-bar">
              <span># {labelFilter}</span>
              <button onClick={() => setLabelFilter(null)} title="Clear filter">✕</button>
            </div>
            {filtered.length === 0 && <div className="empty">No notes with this label.</div>}
            {filtered.map((n) => (
              <div
                key={n.path}
                className={"tree-item note" + (p.selected === n.path ? " selected" : "")}
                onClick={() => p.selected !== n.path && p.onSelect(n.path)}
                onContextMenu={(e) => openMenu(e, n)}
              >
                {n.name}
              </div>
            ))}
          </>
        ) : (
          <>
            {p.tree.length === 0 && <div className="empty">Nothing here yet. Use ＋ Note or ＋ Folder.</div>}
            {p.tree.map((n) => (
              <NodeView key={n.path} node={n} p={p} onMenu={openMenu} />
            ))}
          </>
        )}
      </div>

      {labelTree.length > 0 && (
        <div className="labels-section">
          <div className="section-title">Labels</div>
          {labelTree.map((n) => (
            <LabelView key={n.full} node={n} active={labelFilter} onPick={(f) => setLabelFilter(labelFilter === f ? null : f)} />
          ))}
        </div>
      )}

      <button className="link" onClick={p.onChangeFolder}>Change folder</button>

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.node)} onClose={() => setMenu(null)} />}
      {moving && (
        <MoveDialog
          name={moving.name}
          targets={movePicks(moving)}
          onPick={(dest) => {
            p.onMove(moving, dest);
            setMoving(null);
          }}
          onCancel={() => setMoving(null)}
        />
      )}
    </aside>
  );
}
