import { useEffect, useRef, useState, type RefObject } from "react";
import type { Editor } from "@tiptap/react";
import { activeHeading, headingsOf, type Heading } from "./lib/outline";
import { onCommand } from "./lib/commands";

const KEY = "notekeeper.outlineOpen";
const loadOpen = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
const saveOpen = (v: boolean) => {
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    // the preference just isn't remembered
  }
};

// Side panel listing the note's headings; click one to jump there. ⌘/Ctrl+Shift+O toggles it.
export default function Outline({ editor, scroller }: { editor: Editor; scroller: RefObject<HTMLDivElement | null> }) {
  const [open, setOpen] = useState(loadOpen);
  const [headings, setHeadings] = useState<Heading[]>(() => headingsOf(editor.getJSON()));
  const [active, setActive] = useState(0);

  const toggle = () => {
    saveOpen(!open);
    setOpen(!open);
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        toggleRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    const off = onCommand("toggle-outline", () => toggleRef.current());
    return () => {
      window.removeEventListener("keydown", onKey);
      off();
    };
  }, []);

  // live list, debounced
  useEffect(() => {
    if (!open) return;
    let t: number | undefined;
    const refresh = () => {
      const next = headingsOf(editor.getJSON());
      setHeadings((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    const onUpdate = () => {
      window.clearTimeout(t);
      t = window.setTimeout(refresh, 250);
    };
    refresh();
    editor.on("update", onUpdate);
    return () => {
      window.clearTimeout(t);
      editor.off("update", onUpdate);
    };
  }, [editor, open]);

  // highlight the heading in view
  useEffect(() => {
    const el = scroller.current;
    if (!open || !el) return;
    const compute = () => {
      const nodes = el.querySelectorAll<HTMLElement>(".tiptap h1, .tiptap h2, .tiptap h3, .tiptap h4, .tiptap h5, .tiptap h6");
      const line = el.getBoundingClientRect().top + 24;
      setActive(activeHeading(Array.from(nodes, (n) => n.getBoundingClientRect().top), line));
    };
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(compute);
    };
    compute();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", onScroll);
    };
  }, [scroller, open, headings]);

  function jump(index: number) {
    let n = 0;
    let found = -1;
    editor.state.doc.descendants((node, pos) => {
      if (found >= 0) return false;
      if (node.type.name === "heading") {
        if (n === index) found = pos;
        n++;
      }
      return true;
    });
    if (found < 0) return;
    editor.chain().focus().setTextSelection(found + 1).run();
    const dom = editor.view.nodeDOM(found);
    if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "start", behavior: "smooth" });
    setActive(index);
  }

  if (!open) {
    return (
      <button className="outline-open" title="Show the outline (⇧⌘O)" onMouseDown={(e) => e.preventDefault()} onClick={toggle}>
        Outline
      </button>
    );
  }
  const minLevel = headings.reduce((m, h) => Math.min(m, h.level), 6);
  return (
    <aside className="outline">
      <div className="outline-head">
        <span>Outline</span>
        <button title="Hide the outline (⇧⌘O)" onMouseDown={(e) => e.preventDefault()} onClick={toggle}>
          ×
        </button>
      </div>
      {headings.length === 0 ? (
        <div className="outline-empty">No headings yet. Use H1–H3 in the toolbar to add some.</div>
      ) : (
        <div className="outline-list">
          {headings.map((h) => (
            <div
              key={h.index}
              className={"outline-item" + (h.index === active ? " active" : "")}
              style={{ paddingLeft: 8 + (h.level - minLevel) * 14 }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => jump(h.index)}
              title={h.text}
            >
              {h.text || "(empty heading)"}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
