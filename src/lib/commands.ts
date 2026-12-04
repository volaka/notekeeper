import { useEffect, useRef } from "react";
import type { PaletteCommand } from "./commandRank";

/*
 * Command registry (feeds the command palette, Cmd/Ctrl+Shift+P).
 *
 * Adding a command from anywhere:
 *   registerCommand({ id: "daily.open", title: "Open daily note", run: () => openDaily() });
 * It returns an unregister function. In a React component use the hook, which always runs the
 * latest closure (so `run` and `when` may read current state):
 *   useRegisterCommands(() => [
 *     { id: "outline.toggle", title: "Toggle outline", shortcut: "Mod+Shift+O", run: toggleOutline },
 *     { id: "note.history", title: "Show version history", when: () => !!selected, run: openHistory },
 *   ]);
 * The list of IDs is fixed at mount; only `run` / `when` follow the latest render.
 * `shortcut` is only a hint shown in the palette ("Mod" = Cmd on the Mac, Ctrl elsewhere); the key
 * handling itself stays where it is. `when` hides the command while it cannot run (e.g. no note open).
 * IDs must be unique: registering an ID again replaces the earlier command.
 * For actions owned by a component that App cannot reach (editor, sidebar), `run` can call
 * `emitCommand("name")` and that component listens with `onCommand("name", fn)` in an effect.
 */
export type Command = PaletteCommand & { run: () => void };

const registry = new Map<string, Command>();

export function registerCommand(cmd: Command): () => void {
  registry.set(cmd.id, cmd);
  return () => {
    if (registry.get(cmd.id) === cmd) registry.delete(cmd.id);
  };
}

export function listCommands(): Command[] {
  return [...registry.values()];
}

export function useRegisterCommands(build: () => Command[]) {
  const latest = useRef<Command[]>([]);
  latest.current = build();
  useEffect(() => {
    const offs = latest.current.map((c) => {
      const find = () => latest.current.find((x) => x.id === c.id);
      return registerCommand({
        id: c.id,
        title: c.title,
        shortcut: c.shortcut,
        when: () => find()?.when?.() ?? true,
        run: () => find()?.run(),
      });
    });
    return () => offs.forEach((off) => off());
  }, []);
}

const EVENT = "notekeeper:command";
export const emitCommand = (name: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: name }));
export function onCommand(name: string, fn: () => void): () => void {
  const h = (e: Event) => {
    if ((e as CustomEvent).detail === name) fn();
  };
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}
