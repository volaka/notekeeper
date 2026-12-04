import { useEffect, useRef, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { clearFind, getFindState, replaceAll, replaceCurrent, scrollToCurrent, setCurrent, setFind } from "./lib/FindReplace";
import { countLabel, stepIndex } from "./lib/findMatches";

type Props = {
  editor: Editor;
  initial: string;
  focusTick: number; // bumps when Cmd/Ctrl+F is pressed again: focus the field
  readOnly: boolean;
  onClose: () => void;
};

// The find & replace bar over the editor. The matching itself is the FindReplace plugin.
export default function FindBar({ editor, initial, focusTick, readOnly, onClose }: Props) {
  const [query, setQuery] = useState(initial);
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const { total, current } = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const st = getFindState(e.state);
      return { total: st?.mode === "find" ? st.matches.length : 0, current: st?.current ?? 0 };
    },
  });

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [focusTick]);

  useEffect(() => {
    setFind(editor, query ? [query] : [], caseSensitive);
    scrollToCurrent(editor);
  }, [query, caseSensitive]);

  useEffect(
    () => () => {
      // (search highlights set while the bar closes must stay)
      if (!editor.isDestroyed && getFindState(editor.state)?.mode === "find") clearFind(editor);
    },
    []
  );

  function step(dir: 1 | -1) {
    if (total === 0) return;
    setCurrent(editor, stepIndex(current, total, dir));
    scrollToCurrent(editor);
  }

  function close() {
    onClose();
    editor.commands.focus();
  }

  function replaceOne() {
    if (replaceCurrent(editor, replacement)) scrollToCurrent(editor);
  }

  return (
    <div className="find-bar" onKeyDown={(e) => e.stopPropagation()}>
      <div className="find-row">
        <input
          ref={input}
          value={query}
          placeholder="Find"
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              step(e.shiftKey ? -1 : 1);
            } else if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
        />
        <span className="find-count">{query ? countLabel(current, total) : ""}</span>
        <button className={caseSensitive ? "active" : ""} title="Match case" onClick={() => setCaseSensitive(!caseSensitive)}>
          Aa
        </button>
        <button title="Previous match (Shift+Enter)" disabled={total === 0} onClick={() => step(-1)}>
          ↑
        </button>
        <button title="Next match (Enter)" disabled={total === 0} onClick={() => step(1)}>
          ↓
        </button>
        <button title="Close (Esc)" onClick={close}>
          ✕
        </button>
      </div>
      {!readOnly && (
        <div className="find-row">
          <input
            value={replacement}
            placeholder="Replace with"
            spellCheck={false}
            onChange={(e) => setReplacement(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                replaceOne();
              } else if (e.key === "Escape") {
                e.preventDefault();
                close();
              }
            }}
          />
          <button disabled={total === 0} onClick={replaceOne}>
            Replace
          </button>
          <button disabled={total === 0} onClick={() => replaceAll(editor, replacement)}>
            All
          </button>
        </div>
      )}
    </div>
  );
}
