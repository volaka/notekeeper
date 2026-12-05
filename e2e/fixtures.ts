import { expect, test as base, type Page } from "@playwright/test";
import { installTauri, type Disk, type Seed } from "./tauri-mock";

export const HOME = "/Users/e2e";
export const ROOT = `${HOME}/Notes`;
export const CONFIG = `${HOME}/.config/notekeeper/config.json`;

export const NOTES: Record<string, string> = {
  "Garden plan.md": "---\ntopic: outdoors\n---\n\n# Spring\n\nSee [Seed list](Shopping/Seed%20list.md).\n\n> Mend the fence.\n",
  "Shopping/Seed list.md": "# Seeds\n\nRunner beans\n",
};

type Options = { notes?: Record<string, string>; config?: string | Record<string, unknown> };

export class App {
  constructor(readonly page: Page) {}

  // Starts the app on a fresh disk. By default the sample notes are there and "Garden plan" is open.
  async start({ notes = NOTES, config }: Options = {}) {
    const settings = config ?? { notesPath: ROOT, lastNote: `${ROOT}/Garden plan.md`, autosaveMs: 300 };
    const seed: Seed = {
      home: HOME,
      dirs: [ROOT, `${HOME}/.config/notekeeper`],
      files: {
        ...Object.fromEntries(Object.entries(notes).map(([name, text]) => [`${ROOT}/${name}`, text])),
        [CONFIG]: typeof settings === "string" ? settings : JSON.stringify(settings),
      },
    };
    await this.page.addInitScript(installTauri, seed);
    await this.page.goto("/");
  }

  read = (path: string) => this.page.evaluate((p) => ((window as any).__disk as Disk).read(p), path);
  note = (name: string) => this.read(`${ROOT}/${name}`);
  files = () => this.page.evaluate(() => ((window as any).__disk as Disk).list());
  changeOutside = (name: string, text: string) =>
    this.page.evaluate(([p, t]) => ((window as any).__disk as Disk).write(p, t), [`${ROOT}/${name}`, text]);
  failWrites = (fail: boolean) => this.page.evaluate((f) => ((window as any).__disk as Disk).failWrites(f), fail);

  editor = () => this.page.locator(".tiptap");
  status = () => this.page.locator(".status");
  treeNote = (name: string) => this.page.locator(".tree-item.note", { hasText: name }).first();

  // puts the cursor at the end of the paragraph or heading containing `text`
  async typeAfter(text: string, typed: string) {
    await this.editor().getByText(text).click();
    await this.page.keyboard.press("End");
    await this.page.keyboard.type(typed);
  }
}

// Every test also fails on an uncaught error in the page, or on a Tauri command the mock lacks.
export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await use(new App(page));
    expect(errors, "uncaught errors in the page").toEqual([]);
    expect(await page.evaluate(() => (window as any).__disk?.unknown ?? []), "commands the mock lacks").toEqual([]);
  },
});

export { expect };
