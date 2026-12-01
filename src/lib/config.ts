import { homeDir, join } from "@tauri-apps/api/path";
import { exists, mkdir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

export type SortMode = "name" | "modified";
export type Theme = "dark" | "light";
export type Config = { notesPath: string; lastNote?: string; sort?: SortMode; theme?: Theme };

// ~/.config/notekeeper/config.json
async function configPaths() {
  const dir = await join(await homeDir(), ".config", "notekeeper");
  return { dir, file: await join(dir, "config.json") };
}

export async function loadConfig(): Promise<Config | null> {
  const { file } = await configPaths();
  if (!(await exists(file))) return null;
  try {
    const cfg = JSON.parse(await readTextFile(file));
    if (typeof cfg.notesPath !== "string") return null;
    return {
      notesPath: cfg.notesPath,
      lastNote: typeof cfg.lastNote === "string" ? cfg.lastNote : undefined,
      sort: cfg.sort === "modified" ? "modified" : "name",
      theme: cfg.theme === "light" ? "light" : "dark",
    };
  } catch {
    return null;
  }
}

export async function saveConfig(cfg: Config): Promise<void> {
  const { dir, file } = await configPaths();
  await mkdir(dir, { recursive: true });
  await writeTextFile(file, JSON.stringify(cfg, null, 2) + "\n");
}
