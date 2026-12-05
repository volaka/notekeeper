import { useEffect, useMemo, useRef, useState } from "react";
import type { TreeNode } from "./lib/notes";
import { onCommand } from "./lib/commands";
import type { SortMode } from "./lib/config";
import { isInside } from "./lib/fsops";
import { buildLabelTree, collectLabels, flattenNotes, matchesLabel, type LabelNode } from "./lib/labels";
import { parseQuery } from "./lib/searchQuery";
import { requestHighlight } from "./lib/searchHighlight";
import { searchNotes, type SearchResult } from "./lib/search";
import { sortNotes, sortTree } from "./lib/sort";
import { chipStyle, type LabelColors } from "./lib/labelColors";
import ContextMenu, { type MenuItem } from "./ContextMenu";
import MoveDialog, { type MoveTarget } from "./MoveDialog";
import NoteDate from "./NoteDate";
import { FolderIcon, NoteIcon } from "./Icons";

type Props = {
  tree: TreeNode[];
  rootPath: string;
  selected: string | null;
  renamingPath: string | null;
  onSelect: (path: string) => void;
  onNewNote: (dir: string) => void;
  onNewFolder: (dir: string) => void;
  onNewFromTemplate: (dir: string) => void;
  onOpenDaily: () => void;
  onPickDaily: (anchor: DOMRect) => void;
  onRenameStart: (path: string) => void;
  onRenameCommit: (node: TreeNode, name: string) => void;
  onRenameCancel: () => void;
  onMove: (node: TreeNode, destDir: string) => void;
  onDelete: (node: TreeNode) => void;
  onOpenTrash: () => void;
  onReveal: (node: TreeNode) => void;
  sort: SortMode;
  onSortChange: (mode: SortMode) => void;
  onTogglePin: (node: Extract<TreeNode, { kind: "note" }>) => void;
  onOpenSettings: () => void;
  onOpenTasks: () => void;
  onHistory: (node: Extract<TreeNode, { kind: "note" }>) => void;
  labelColors: LabelColors;
  onLabelMenu: (label: string, x: number, y: number) => void;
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

type Dnd = {
  dropTarget: string | null;
  start: (node: TreeNode, e: React.DragEvent) => void;
  end: () => void;
  over: (dest: string, e: React.DragEvent) => void;
  leave: (dest: string, e: React.DragEvent) => void;
  drop: (dest: string, e: React.DragEvent) => void;
};

type NodeProps = {
  node: TreeNode;
  p: Props;
  dnd: Dnd;
  onMenu: (e: React.MouseEvent, node: TreeNode) => void;
};

function NodeView({ node, p, dnd, onMenu }: NodeProps) {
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
        draggable={!renaming}
        onDragStart={(e) => dnd.start(node, e)}
        onDragEnd={dnd.end}
        onDragOver={(e) => e.stopPropagation()} // a note is not a drop target (and must not fall through to top level)
      >
        <span className="chev" />
        <NoteIcon />
        <span className="name">{label}</span>
        {!renaming && <NoteDate ms={node.mtime} />}
      </div>
    );
  }
  return (
    <div>
      <div
        className={"tree-item folder" + (dnd.dropTarget === node.path ? " drop-target" : "")}
        onClick={() => !renaming && setOpen(!open)}
        onDoubleClick={() => p.onRenameStart(node.path)}
        onContextMenu={(e) => onMenu(e, node)}
        draggable={!renaming}
        onDragStart={(e) => dnd.start(node, e)}
        onDragEnd={dnd.end}
        onDragOver={(e) => dnd.over(node.path, e)}
        onDragLeave={(e) => dnd.leave(node.path, e)}
        onDrop={(e) => dnd.drop(node.path, e)}
      >
        <span className="chev">{open ? "▾" : "▸"}</span>
        <FolderIcon open={open} />
        <span className="name">{label}</span>
      </div>
      {open && (
        <div
          className="tree-children"
          onDragOver={(e) => dnd.over(node.path, e)} // gaps between nested rows count as "inside this folder"
          onDragLeave={(e) => dnd.leave(node.path, e)}
          onDrop={(e) => dnd.drop(node.path, e)}
        >
          {node.children.map((c) => (
            <NodeView key={c.path} node={c} p={p} dnd={dnd} onMenu={onMenu} />
          ))}
        </div>
      )}
    </div>
  );
}

type LabelViewProps = {
  node: LabelNode;
  active: string | null;
  onPick: (full: string) => void;
  colors: LabelColors;
  onMenu: (label: string, x: number, y: number) => void;
};

function LabelView({ node, active, onPick, colors, onMenu }: LabelViewProps) {
  return (
    <div>
      <div
        className={"tree-item label" + (active === node.full ? " selected" : "")}
        style={chipStyle(node.full, colors)}
        onClick={() => onPick(node.full)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onMenu(node.full, e.clientX, e.clientY);
        }}
        title="Right-click to rename or change the color"
      >
        # {node.name}
      </div>
      {node.children.length > 0 && (
        <div className="tree-children">
          {node.children.map((c) => (
            <LabelView key={c.full} node={c} active={active} onPick={onPick} colors={colors} onMenu={onMenu} />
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
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [dragging, setDragging] = useState<TreeNode | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const rootName = p.rootPath.split(/[\\/]/).filter(Boolean).pop() ?? p.rootPath;
  const labels = useMemo(() => collectLabels(p.tree), [p.tree]);
  const labelTree = useMemo(() => buildLabelTree(labels), [labels]);
  const filtered = useMemo(
    () => (labelFilter ? sortNotes(flattenNotes(p.tree).filter((n) => matchesLabel(n.labels, labelFilter)), p.sort) : []),
    [p.tree, labelFilter, p.sort]
  );
  const shownTree = useMemo(() => sortTree(p.tree, p.sort), [p.tree, p.sort]);
  const pinned = useMemo(() => sortNotes(flattenNotes(p.tree).filter((n) => n.pinned), "name"), [p.tree]);

  // Cmd/Ctrl+K jumps to the search box; Cmd/Ctrl+F too, but only with no note open (otherwise it is the note's find bar)
  const searchInput = useRef<HTMLInputElement>(null);
  const noteOpen = useRef(false);
  noteOpen.current = p.selected !== null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && (k === "k" || (k === "f" && !noteOpen.current))) {
        e.preventDefault();
        searchInput.current?.focus();
        searchInput.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // command palette: "Search notes" / "Move note to…" for the open note
  const focusSearch = () => {
    searchInput.current?.focus();
    searchInput.current?.select();
  };
  const moveOpenNote = () => {
    const node = flattenNotes(p.tree).find((n) => n.path === p.selected);
    if (node) setMoving(node);
  };
  const paletteRef = useRef({ focusSearch, moveOpenNote });
  paletteRef.current = { focusSearch, moveOpenNote };
  useEffect(() => {
    const offs = [onCommand("focus-search", () => paletteRef.current.focusSearch()), onCommand("move-note", () => paletteRef.current.moveOpenNote())];
    return () => offs.forEach((off) => off());
  }, []);

  // Search: debounced; a counter drops results of outdated queries.
  const searchSeq = useRef(0);
  useEffect(() => {
    const seq = ++searchSeq.current;
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const found = await searchNotes(p.tree, query, labelFilter, p.rootPath);
      if (seq === searchSeq.current) setResults(found);
    }, 200);
    return () => window.clearTimeout(t);
  }, [query, p.tree, labelFilter, p.rootPath]);

  const parentOf = (path: string) => path.replace(/[\\/][^\\/]*$/, "");
  const canDrop = (dest: string) => !!dragging && dest !== parentOf(dragging.path) && !isInside(dest, dragging.path);
  const dnd: Dnd = {
    dropTarget,
    start: (node, e) => {
      e.dataTransfer.setData("text/plain", node.path); // WebKit needs data set for the drag to start
      e.dataTransfer.effectAllowed = "move";
      setDragging(node);
    },
    end: () => {
      setDragging(null);
      setDropTarget(null);
    },
    over: (dest, e) => {
      e.stopPropagation();
      if (!canDrop(dest)) return; // not preventing default = not a valid drop here
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDropTarget(dest);
    },
    leave: (dest, e) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setDropTarget((t) => (t === dest ? null : t));
    },
    drop: (dest, e) => {
      e.stopPropagation();
      e.preventDefault();
      const node = dragging;
      setDragging(null);
      setDropTarget(null);
      if (node && canDrop(dest)) p.onMove(node, dest);
    },
  };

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
        { label: "New from template…", onClick: () => p.onNewFromTemplate(p.rootPath) },
      ];
    }
    const common: MenuItem[] = [
      { label: "Reveal in Finder", onClick: () => p.onReveal(node) },
      ...(node.kind === "note" ? [{ label: node.pinned ? "Unpin" : "Pin to top", onClick: () => p.onTogglePin(node) }] : []),
      ...(node.kind === "note" ? [{ label: "History…", onClick: () => p.onHistory(node) }] : []),
      { label: "Rename", onClick: () => p.onRenameStart(node.path) },
      { label: "Move to…", onClick: () => setMoving(node) },
      { label: "Delete", danger: true, onClick: () => p.onDelete(node) },
    ];
    return node.kind === "folder"
      ? [
          { label: "New note here", onClick: () => p.onNewNote(node.path) },
          { label: "New folder here", onClick: () => p.onNewFolder(node.path) },
          { label: "New from template here…", onClick: () => p.onNewFromTemplate(node.path) },
          ...common,
        ]
      : common;
  }

  function movePicks(node: TreeNode): MoveTarget[] {
    const parent = parentOf(node.path);
    const all: MoveTarget[] = [{ path: p.rootPath, label: `${rootName} (top level)` }, ...folderTargets(p.tree, p.rootPath)];
    return all.filter((t) => t.path !== parent && !isInside(t.path, node.path));
  }

  return (
    <aside className="sidebar" onContextMenu={(e) => openMenu(e, null)}>
      <div className="sidebar-head">
        <div className="head-top">
          <span className="root-name" title={p.rootPath}>{rootName}</span>
          <select className="sort" value={p.sort} onChange={(e) => p.onSortChange(e.target.value as SortMode)} title="Sort notes">
            <option value="name">Sort: Name</option>
            <option value="modified">Sort: Modified</option>
          </select>
        </div>
        <div className="head-actions">
          <button onClick={() => p.onNewNote(p.rootPath)} title="New note">＋ Note</button>
          <button onClick={() => p.onNewFolder(p.rootPath)} title="New folder">＋ Folder</button>
        </div>
        <div className="head-actions">
          <button onClick={() => p.onNewFromTemplate(p.rootPath)} title="New from template (⇧⌘N)">Template</button>
          <button onClick={p.onOpenDaily} title="Open today's daily note (⌘D)">Today</button>
          <button onClick={(e) => p.onPickDaily(e.currentTarget.getBoundingClientRect())} title="Daily note for another date" aria-label="Pick a date" className="head-narrow">▾</button>
        </div>
      </div>

      <div className="search">
        <input
          ref={searchInput}
          value={query}
          placeholder="Search notes…  (⌘K)"
          title={'Search syntax: word  "exact phrase"  -exclude  label:name  folder:path'}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
        />
        {query && <button onClick={() => setQuery("")} title="Clear search">✕</button>}
      </div>

      <div
        className={"tree" + (dropTarget === p.rootPath ? " drop-root" : "")}
        onDragOver={(e) => dnd.over(p.rootPath, e)}
        onDragLeave={(e) => dnd.leave(p.rootPath, e)}
        onDrop={(e) => dnd.drop(p.rootPath, e)}
      >
        {query.trim() ? (
          <>
            {labelFilter && (
              <div className="filter-bar" style={chipStyle(labelFilter, p.labelColors)}>
                <span># {labelFilter}</span>
                <button onClick={() => setLabelFilter(null)} title="Clear filter">✕</button>
              </div>
            )}
            {results.length === 0 && <div className="empty">No matches.</div>}
            {results.map(({ note, snippet }) => (
              <div
                key={note.path}
                className={"result" + (p.selected === note.path ? " selected" : "")}
                onClick={() => {
                  requestHighlight(note.path, parseQuery(query).terms); // the editor marks the matched words
                  if (p.selected !== note.path) p.onSelect(note.path);
                }}
                onContextMenu={(e) => openMenu(e, note)}
              >
                <div className="result-title">
                  <NoteIcon />
                  <span>{note.name}</span>
                </div>
                {snippet && <div className="result-snippet">{snippet}</div>}
              </div>
            ))}
          </>
        ) : labelFilter ? (
          <>
            <div className="filter-bar" style={chipStyle(labelFilter, p.labelColors)}>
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
                <NoteIcon />
                <span className="name">{n.name}</span>
                <NoteDate ms={n.mtime} />
              </div>
            ))}
          </>
        ) : (
          <>
            {pinned.length > 0 && (
              <div className="pinned-section">
                <div className="section-title">Pinned</div>
                {pinned.map((n) => (
                  <div
                    key={n.path}
                    className={"tree-item note" + (p.selected === n.path ? " selected" : "")}
                    onClick={() => p.selected !== n.path && p.onSelect(n.path)}
                    onContextMenu={(e) => openMenu(e, n)}
                  >
                    <NoteIcon />
                    <span className="name">{n.name}</span>
                  </div>
                ))}
              </div>
            )}
            {p.tree.length === 0 && <div className="empty">Nothing here yet. Use ＋ Note or ＋ Folder.</div>}
            {shownTree.map((n) => (
              <NodeView key={n.path} node={n} p={p} dnd={dnd} onMenu={openMenu} />
            ))}
          </>
        )}
      </div>

      {labelTree.length > 0 && (
        <div className="labels-section">
          <div className="section-title">Labels</div>
          {labelTree.map((n) => (
            <LabelView key={n.full} node={n} active={labelFilter} onPick={(f) => setLabelFilter(labelFilter === f ? null : f)} colors={p.labelColors} onMenu={p.onLabelMenu} />
          ))}
        </div>
      )}

      <div className="sidebar-foot">
        <button className="link" onClick={p.onOpenTasks} title="Tasks (Ctrl/Cmd+Shift+T)">Tasks</button>
        <button className="link" onClick={p.onOpenTrash}>Trash</button>
        <button className="link" onClick={p.onOpenSettings}>Settings</button>
      </div>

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
