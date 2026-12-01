import { useEffect, useRef, useState, type RefObject } from "react";
import type { ChainedCommands, Editor } from "@tiptap/react";

type Hover = { table: HTMLTableElement; cell: HTMLTableCellElement };

// Hover helpers on tables: grips above/left of the hovered column/row (insert/delete menu)
// and "+" buttons at the right and bottom edge (add a column/row at the end).
export default function TableControls({
  editor,
  scroller,
  onError,
}: {
  editor: Editor;
  scroller: RefObject<HTMLDivElement | null>;
  onError?: (msg: string) => void;
}) {
  const [hover, setHover] = useState<Hover | null>(null);
  const [menu, setMenu] = useState<"col" | "row" | null>(null);
  const [, redraw] = useState(0);
  const hideTimer = useRef<number | null>(null);
  const menuRef = useRef(menu);
  menuRef.current = menu;

  const cancelHide = () => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
  };
  const scheduleHide = () => {
    cancelHide();
    hideTimer.current = window.setTimeout(() => {
      if (menuRef.current === null) setHover(null);
    }, 250);
  };

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const onMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(".tc")) return cancelHide(); // pointer is on one of our own buttons
      const cell = target.closest("td, th") as HTMLTableCellElement | null;
      const table = cell?.closest("table") as HTMLTableElement | null;
      if (cell && table) {
        cancelHide();
        setHover((prev) => (prev && prev.cell === cell ? prev : { table, cell }));
      } else {
        scheduleHide();
      }
    };
    const onChange = () => {
      // the table DOM is rebuilt on edits: drop stale references, re-measure the rest
      setHover((h) => (h && h.cell.isConnected ? h : null));
      redraw((n) => n + 1);
    };
    box.addEventListener("mousemove", onMove);
    box.addEventListener("mouseleave", scheduleHide);
    editor.on("update", onChange);
    window.addEventListener("resize", onChange);
    return () => {
      box.removeEventListener("mousemove", onMove);
      box.removeEventListener("mouseleave", scheduleHide);
      editor.off("update", onChange);
      window.removeEventListener("resize", onChange);
      cancelHide();
    };
  }, [editor]);

  // close the menu when clicking anywhere else
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".tc")) {
        setMenu(null);
        scheduleHide();
      }
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [menu]);

  const box = scroller.current;
  if (!box || !hover || !hover.table.isConnected || !hover.cell.isConnected) return null;

  // position of an element in the scroller's content coordinates (so it scrolls with the note)
  const rel = (el: Element) => {
    const r = el.getBoundingClientRect();
    const c = box.getBoundingClientRect();
    return { left: r.left - c.left + box.scrollLeft, top: r.top - c.top + box.scrollTop, width: r.width, height: r.height };
  };

  const { table, cell } = hover;
  const row = cell.parentElement as HTMLTableRowElement;
  const t = rel(table);
  const c = rel(cell);
  const r = rel(row);
  const isHeaderRow = row.rowIndex === 0 && cell.tagName === "TH";

  // Put the cursor in that cell, then run the table command on it.
  function act(target: HTMLElement, fn: (chain: ChainedCommands) => ChainedCommands) {
    try {
      const pos = editor.view.posAtDOM(target.querySelector("p") ?? target, 0);
      const ok = fn(editor.chain().focus().setTextSelection(pos)).run();
      if (!ok) onError?.("The table command could not run here.");
    } catch (e) {
      onError?.(`Table action failed: ${e}`);
    }
    setMenu(null);
    setHover(null);
  }

  const keepSelection = (e: React.MouseEvent) => e.preventDefault();
  const lastRow = table.rows[table.rows.length - 1];
  const lastCellOfRow = row.lastElementChild as HTMLElement;
  const cellInLastRow = (lastRow.cells[cell.cellIndex] ?? lastRow.lastElementChild) as HTMLElement;

  return (
    <div className="tc-root" onMouseEnter={cancelHide} onMouseLeave={scheduleHide}>
      <button
        className="tc tc-btn tc-col"
        style={{ left: c.left + c.width / 2 - 14, top: t.top - 20 }}
        title="Column options"
        onMouseDown={keepSelection}
        onClick={() => setMenu(menu === "col" ? null : "col")}
      >
        ⋯
      </button>
      <button
        className="tc tc-btn tc-row"
        style={{ left: t.left - 20, top: r.top + r.height / 2 - 14 }}
        title="Row options"
        onMouseDown={keepSelection}
        onClick={() => setMenu(menu === "row" ? null : "row")}
      >
        ⋮
      </button>
      <button
        className="tc tc-btn tc-add"
        style={{ left: t.left + t.width + 4, top: t.top + t.height / 2 - 10 }}
        title="Add column at the end"
        onMouseDown={keepSelection}
        onClick={() => act(lastCellOfRow, (ch) => ch.addColumnAfter())}
      >
        +
      </button>
      <button
        className="tc tc-btn tc-add"
        style={{ left: t.left + t.width / 2 - 10, top: t.top + t.height + 4 }}
        title="Add row at the end"
        onMouseDown={keepSelection}
        onClick={() => act(cellInLastRow, (ch) => ch.addRowAfter())}
      >
        +
      </button>

      {menu === "col" && (
        <div className="tc tc-menu" style={{ left: c.left + c.width / 2 - 14, top: t.top - 2 }} onMouseDown={keepSelection}>
          <button onClick={() => act(cell, (ch) => ch.addColumnBefore())}>Insert column left</button>
          <button onClick={() => act(cell, (ch) => ch.addColumnAfter())}>Insert column right</button>
          <button className="danger" onClick={() => act(cell, (ch) => ch.deleteColumn())}>Delete column</button>
          <button className="danger" onClick={() => act(cell, (ch) => ch.deleteTable())}>Delete table</button>
        </div>
      )}
      {menu === "row" && (
        <div className="tc tc-menu" style={{ left: t.left - 2, top: r.top + r.height / 2 + 16 }} onMouseDown={keepSelection}>
          {!isHeaderRow && <button onClick={() => act(cell, (ch) => ch.addRowBefore())}>Insert row above</button>}
          <button onClick={() => act(cell, (ch) => ch.addRowAfter())}>Insert row below</button>
          <button className="danger" onClick={() => act(cell, (ch) => ch.deleteRow())}>Delete row</button>
          <button className="danger" onClick={() => act(cell, (ch) => ch.deleteTable())}>Delete table</button>
        </div>
      )}
    </div>
  );
}
