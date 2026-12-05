import { CONFIG, expect, HOME, ROOT, test } from "./fixtures";

const saved = async (app: { read(path: string): Promise<string | null> }) => JSON.parse((await app.read(CONFIG))!);

test("a chosen palette is applied and remembered", async ({ app, page }) => {
  await app.start();
  await page.locator(".sidebar-foot button", { hasText: "Settings" }).click();
  await page.getByTitle("Paper & forest").click();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "forest");
  await expect.poll(() => saved(app)).toMatchObject({ formatVersion: 1, palette: "forest" });
});

test("a damaged settings file is copied aside", async ({ app, page }) => {
  await app.start({ config: '{ "notesPath": "/bro' });
  await expect(page.locator(".welcome .warn")).toContainText("config.damaged.json");
  expect(await app.read(`${HOME}/.config/notekeeper/config.damaged.json`)).toBe('{ "notesPath": "/bro');
});

test("settings from a newer version are left alone", async ({ app, page }) => {
  const text = JSON.stringify({ formatVersion: 99, notesPath: ROOT });
  await app.start({ config: text });
  await expect(page.locator(".welcome .warn")).toContainText("newer Notekeeper");
  await expect(page.getByRole("button", { name: "Choose notes folder" })).toHaveCount(0);
  expect(await app.read(CONFIG)).toBe(text);
});

test("settings survive choosing a new folder when the old one is gone", async ({ app, page }) => {
  await app.start({ config: { notesPath: `${HOME}/Gone`, theme: "light", palette: "forest", fontSize: 20 } });
  await page.getByRole("button", { name: "Choose notes folder" }).click();
  await expect(app.treeNote("Garden plan")).toBeVisible();
  await expect.poll(() => saved(app)).toMatchObject({ notesPath: ROOT, theme: "light", palette: "forest", fontSize: 20 });
});
