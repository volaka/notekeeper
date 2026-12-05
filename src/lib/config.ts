import { homeDir, join } from "@tauri-apps/api/path";
import { exists, mkdir, readTextFile } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";

export type SortMode = "name" | "modified";
export type Theme = "dark" | "light";
export const PALETTE_IDS = ["indigo", "teal", "rose", "forest"] as const;
export type Palette = (typeof PALETTE_IDS)[number];
export type EditorWidth = "narrow" | "normal" | "wide";

// Everything the settings window changes. All of it lives in config.json next to the notes folder path.
export type Settings = {
  theme: Theme;
  palette: Palette;
  fontSize: number; // px
  width: EditorWidth;
  autosaveMs: number;
  linkTitles: boolean; // fetch web page titles for pasted links (off by default: it goes online)
  spellcheck: boolean;
  sort: SortMode;
  trashDays: number | null; // null = never empty the trash automatically
  dailyFolder: string;
  templatesFolder: string;
  dailyTemplate: string; // name of a template for new daily notes, "" = none
  historyMinutes: number; // at most one version snapshot per note in this time
  historyKeep: number; // snapshots kept per note
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  palette: "indigo",
  fontSize: 16,
  width: "normal",
  autosaveMs: 800,
  linkTitles: false,
  spellcheck: true,
  sort: "name",
  trashDays: null,
  dailyFolder: "Daily",
  templatesFolder: "Templates",
  dailyTemplate: "",
  historyMinutes: 5,
  historyKeep: 50,
};

export type Config = { notesPath: string; lastNote?: string; labelColors?: Record<string, string>; openTabs?: string[] } & Partial<Settings>;

// ~/.config/notekeeper/config.json
export async function configPaths() {
  const dir = await join(await homeDir(), ".config", "notekeeper");
  return { dir, file: await join(dir, "config.json") };
}

const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const str = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

export function settingsFrom(raw: Record<string, unknown>): Settings {
  const d = DEFAULT_SETTINGS;
  return {
    theme: oneOf(raw.theme, ["dark", "light"], d.theme),
    palette: oneOf(raw.palette, PALETTE_IDS, d.palette),
    fontSize: num(raw.fontSize, 12, 24, d.fontSize),
    width: oneOf(raw.width, ["narrow", "normal", "wide"], d.width),
    autosaveMs: num(raw.autosaveMs, 200, 10000, d.autosaveMs),
    linkTitles: bool(raw.linkTitles, d.linkTitles),
    spellcheck: bool(raw.spellcheck, d.spellcheck),
    sort: oneOf(raw.sort, ["name", "modified"], d.sort),
    trashDays: raw.trashDays === null || raw.trashDays === undefined ? null : num(raw.trashDays, 1, 3650, 30),
    dailyFolder: str(raw.dailyFolder, d.dailyFolder),
    templatesFolder: str(raw.templatesFolder, d.templatesFolder),
    dailyTemplate: typeof raw.dailyTemplate === "string" ? raw.dailyTemplate : d.dailyTemplate,
    historyMinutes: num(raw.historyMinutes, 0, 1440, d.historyMinutes),
    historyKeep: Math.round(num(raw.historyKeep, 1, 1000, d.historyKeep)),
  };
}

function labelColorsFrom(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) if (typeof v === "string") out[k] = v;
  return out;
}

// Bumped only when a later version could no longer be read correctly by this one. Files written up to
// 0.2.0 have no number and are format 1.
export const CONFIG_FORMAT = 1;

export type LoadedConfig =
  | { kind: "none" } // first start
  | { kind: "ok"; config: Config }
  | { kind: "damaged"; backup: string } // unusable; a copy was kept before anything can replace it
  | { kind: "newer" }; // written by a later Notekeeper: must not be replaced

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function keepCopy(dir: string, text: string): Promise<string> {
  for (let n = 1; ; n++) {
    const copy = await join(dir, `config.damaged${n > 1 ? `-${n}` : ""}.json`);
    if (!(await exists(copy))) {
      await writeTextAtomic(copy, text);
      return copy;
    }
    if ((await readTextFile(copy)) === text) return copy; // the same damage, seen again
  }
}

// Throws when the file exists but can't be read, or is damaged and can't be copied: starting fresh
// then would risk replacing settings that are still there.
export async function loadConfig(): Promise<LoadedConfig> {
  const { dir, file } = await configPaths();
  if (!(await exists(file))) return { kind: "none" };
  const text = await readTextFile(file);
  const cfg = parseObject(text);
  if (cfg && typeof cfg.formatVersion === "number" && cfg.formatVersion > CONFIG_FORMAT) return { kind: "newer" };
  if (!cfg || typeof cfg.notesPath !== "string") return { kind: "damaged", backup: await keepCopy(dir, text) };
  return {
    kind: "ok",
    config: {
      notesPath: cfg.notesPath,
      lastNote: typeof cfg.lastNote === "string" ? cfg.lastNote : undefined,
      labelColors: labelColorsFrom(cfg.labelColors),
      openTabs: Array.isArray(cfg.openTabs) ? cfg.openTabs.filter((p: unknown): p is string => typeof p === "string") : [],
      ...settingsFrom(cfg),
    },
  };
}

export async function saveConfig(cfg: Config): Promise<void> {
  const { dir, file } = await configPaths();
  await mkdir(dir, { recursive: true });
  await writeTextAtomic(file, JSON.stringify({ formatVersion: CONFIG_FORMAT, ...cfg }, null, 2) + "\n");
}
