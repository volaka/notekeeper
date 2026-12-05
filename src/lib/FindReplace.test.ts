import { describe, expect, it } from "vitest";
import type { Editor } from "@tiptap/core";
import { Schema } from "@tiptap/pm/model";
import { EditorState, Plugin, type Transaction } from "@tiptap/pm/state";
import { FindReplace, getFindState, setHighlights } from "./FindReplace";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "text*" },
    quote: { group: "block", content: "paragraph+" },
    text: {},
  },
});

// Behaves like TipTap's TrailingNode: after any transaction, a document that doesn't end
// in a paragraph gets one, unless the transaction carries "skipTrailingNode".
const trailingNode = new Plugin({
  appendTransaction(trs, _old, state) {
    if (trs.some((t) => t.getMeta("skipTrailingNode"))) return null;
    if (state.doc.lastChild!.type.name === "paragraph") return null;
    return state.tr.insert(state.doc.content.size, schema.nodes.paragraph.create());
  },
});

// A note that ends in a quote.
function editorWithQuoteAtEnd() {
  const doc = schema.node("doc", null, [schema.node("quote", null, [schema.node("paragraph", null, [schema.text("mend the fence")])])]);
  const addPlugins = FindReplace.config.addProseMirrorPlugins as unknown as () => Plugin[];
  const editor = {
    isDestroyed: false,
    state: EditorState.create({ doc, plugins: [...addPlugins.call({}), trailingNode] }),
    view: { dispatch: (tr: Transaction) => void (editor.state = editor.state.apply(tr)) },
  };
  return editor;
}

describe("search highlights in a note that doesn't end in a paragraph", () => {
  it("shows them, without changing the note", () => {
    const editor = editorWithQuoteAtEnd();
    const before = editor.state.doc;
    setHighlights(editor as unknown as Editor, ["fence"]);
    expect(getFindState(editor.state)?.matches).toHaveLength(1);
    expect(editor.state.doc.eq(before)).toBe(true);
  });

  it("keeps them when moving the cursor makes the editor add its trailing paragraph", () => {
    const editor = editorWithQuoteAtEnd();
    setHighlights(editor as unknown as Editor, ["fence"]);
    editor.view.dispatch(editor.state.tr.setSelection(editor.state.selection));
    expect(getFindState(editor.state)?.mode).toBe("highlight");
  });

  it("still clears them on a real edit", () => {
    const editor = editorWithQuoteAtEnd();
    setHighlights(editor as unknown as Editor, ["fence"]);
    editor.view.dispatch(editor.state.tr.insertText("x", 2));
    expect(getFindState(editor.state)?.mode).toBe("none");
  });
});
