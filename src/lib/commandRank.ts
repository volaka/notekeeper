import { fuzzyScore } from "./fuzzy";

// Pure logic of the command palette: filtering by `when`, ranking with recency, shortcut display.

export type PaletteCommand = { id: string; title: string; shortcut?: string; when?: () => boolean };

export const MAX_RECENT = 12;

// Commands that can run right now (a throwing `when` counts as "not available").
export function availableCommands<T extends PaletteCommand>(commands: T[]): T[] {
  return commands.filter((c) => {
    try {
      return !c.when || c.when();
    } catch {
      return false;
    }
  });
}

// `recents` lists command IDs, most recent first. Returns the new list.
export function pushRecent(recents: string[], id: string, max = MAX_RECENT): string[] {
  return [id, ...recents.filter((r) => r !== id)].slice(0, max);
}

// No query: recently used commands first (most recent first), then the rest in the given order.
// With a query: fuzzy matches on the title, best first; recency adds a small bonus, so it breaks near-ties.
export function rankCommands<T extends PaletteCommand>(commands: T[], query: string, recents: string[], limit = 50): T[] {
  const q = query.trim();
  if (!q) {
    return commands
      .map((c, order) => ({ c, order, r: recents.indexOf(c.id) }))
      .sort((a, b) => (a.r < 0 ? 1 : 0) - (b.r < 0 ? 1 : 0) || (a.r >= 0 ? a.r - b.r : a.order - b.order))
      .slice(0, limit)
      .map((x) => x.c);
  }
  return commands
    .map((c, order) => {
      const i = recents.indexOf(c.id);
      return { c, order, score: fuzzyScore(q, c.title) + (i < 0 ? 0 : recents.length - i) * 0.5 };
    })
    .filter((x) => x.score >= 0 && fuzzyScore(q, x.c.title) >= 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((x) => x.c);
}

// "Mod+Shift+P" -> "⌘⇧P" (mac) or "Ctrl+Shift+P". Mod is Cmd on the Mac and Ctrl elsewhere.
export function formatShortcut(shortcut: string, mac: boolean): string {
  const parts = shortcut.split("+");
  if (!mac) return parts.map((p) => (p === "Mod" ? "Ctrl" : p)).join("+");
  const sym: Record<string, string> = { Mod: "⌘", Cmd: "⌘", Ctrl: "⌃", Shift: "⇧", Alt: "⌥" };
  return parts.map((p) => sym[p] ?? p).join("");
}
