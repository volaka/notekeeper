// File access for daily notes and templates.
import { join } from "@tauri-apps/api/path";
import { exists, mkdir, readDir, readTextFile } from "@tauri-apps/plugin-fs";
import { writeTextAtomic } from "./atomic";
import { applyTemplate, dailyRelPath, defaultDailyText, DEFAULT_TEMPLATES_FOLDER, folderSegments } from "./daily";
import { validName } from "./fsops";

export type DailySettings = { dailyFolder?: string; templatesFolder?: string; dailyTemplate?: string };
export type TemplateInfo = { name: string; path: string };

const joinAll = async (root: string, parts: string[]) => {
  let p = root;
  for (const s of parts) p = await join(p, s);
  return p;
};

export async function templatesDir(root: string, s: DailySettings): Promise<string> {
  return joinAll(root, folderSegments(s.templatesFolder, DEFAULT_TEMPLATES_FOLDER));
}

export async function listTemplates(root: string, s: DailySettings): Promise<TemplateInfo[]> {
  const dir = await templatesDir(root, s);
  if (!(await exists(dir))) return [];
  const out: TemplateInfo[] = [];
  for (const e of await readDir(dir)) {
    if (e.isFile && !e.name.startsWith(".") && e.name.toLowerCase().endsWith(".md")) {
      out.push({ name: e.name.replace(/\.md$/i, ""), path: await join(dir, e.name) });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Path of the note for `date`; created (with its folder) when missing. Returns the path and whether it was just created.
export async function ensureDailyNote(root: string, s: DailySettings, date: Date): Promise<{ path: string; created: boolean }> {
  const rel = dailyRelPath(s.dailyFolder, date);
  const dir = await joinAll(root, rel.slice(0, -1));
  const path = await join(dir, rel[rel.length - 1]);
  if (await exists(path)) return { path, created: false };
  let text = defaultDailyText(date);
  const tpl = s.dailyTemplate?.trim();
  if (tpl) {
    const file = await join(await templatesDir(root, s), tpl.replace(/\.md$/i, "") + ".md");
    if (await exists(file)) text = applyTemplate(await readTextFile(file), { title: rel[rel.length - 1].replace(/\.md$/, ""), date });
  }
  await mkdir(dir, { recursive: true });
  await writeTextAtomic(path, text);
  return { path, created: true };
}

// Creates "<name>.md" in dir from the template; refuses to overwrite.
export async function createFromTemplate(dir: string, template: TemplateInfo, rawName: string): Promise<string> {
  const name = validName(rawName.trim().replace(/\.md$/i, ""));
  const path = await join(dir, `${name}.md`);
  if (await exists(path)) throw new Error(`"${name}" already exists here.`);
  const now = new Date();
  await writeTextAtomic(path, applyTemplate(await readTextFile(template.path), { title: name, date: now, now }));
  return path;
}
