import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

export type MentionState = { from: number; to: number; query: string; x: number; y: number };

// Typing "@" (at the start of a line or after a space) starts a note search: this plugin only reports
// where the "@query" is and forwards keys; the popup itself lives in React.
export const NoteMention = (opts: { onChange: (s: MentionState | null) => void; onKey: (e: KeyboardEvent) => boolean }) =>
  Extension.create({
    name: "noteMention",
    priority: 1000, // see Enter/Arrow keys before the editor's own handlers
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey("noteMention"),
          view: () => ({
            update(view) {
              const { selection } = view.state;
              const $from = selection.$from;
              if (!selection.empty || $from.parent.type.spec.code) return opts.onChange(null);
              const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "￼");
              const m = /(^|\s)@([^\s@]{0,40})$/.exec(before);
              if (!m) return opts.onChange(null);
              const coords = view.coordsAtPos($from.pos);
              opts.onChange({
                from: $from.pos - m[2].length - 1,
                to: $from.pos,
                query: m[2],
                x: coords.left,
                y: coords.bottom,
              });
            },
            destroy: () => opts.onChange(null),
          }),
          props: { handleKeyDown: (_view, e) => opts.onKey(e) },
        }),
      ];
    },
  });
