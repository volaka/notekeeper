import { expect, ROOT, test } from "./fixtures";

test("creates a note, names it and saves what is typed", async ({ app, page }) => {
  await app.start();
  await page.locator(".head-actions button", { hasText: "Note" }).first().click();
  await page.locator("input.rename").fill("Harvest");
  await page.locator("input.rename").press("Enter");
  await expect(app.treeNote("Harvest")).toBeVisible();
  await app.editor().click();
  await page.keyboard.type("Pick the beans");
  await expect.poll(() => app.note("Harvest.md")).toContain("Pick the beans");
});

test("saves an edit and keeps the note's header", async ({ app }) => {
  await app.start();
  await app.typeAfter("Spring", " works");
  await expect.poll(() => app.note("Garden plan.md")).toContain("# Spring works");
  expect(await app.note("Garden plan.md")).toContain("topic: outdoors");
  await expect(app.status()).toContainText("Saved");
});

test("does not rewrite a note that is only opened and clicked in", async ({ app, page }) => {
  await app.start();
  const before = await app.note("Garden plan.md");
  await app.editor().getByText("Mend the fence.").click();
  await app.editor().getByRole("heading", { name: "Spring" }).click();
  await page.waitForTimeout(1000); // well past the autosave delay
  expect(await app.note("Garden plan.md")).toBe(before);
});

test("saves pending edits when another note is opened", async ({ app }) => {
  await app.start({ config: { notesPath: ROOT, lastNote: `${ROOT}/Garden plan.md`, autosaveMs: 10000 } });
  await app.typeAfter("Spring", " soon");
  await app.treeNote("Seed list").click();
  await expect(app.editor()).toContainText("Runner beans");
  await expect.poll(() => app.note("Garden plan.md")).toContain("# Spring soon");
});

test("renaming a note updates the links that point to it", async ({ app, page }) => {
  await app.start();
  await app.treeNote("Seed list").click({ button: "right" });
  await page.locator(".ctx button", { hasText: "Rename" }).click();
  await page.locator("input.rename").fill("Seed order");
  await page.locator("input.rename").press("Enter");
  await expect.poll(() => app.note("Shopping/Seed order.md")).toContain("Runner beans");
  expect(await app.note("Shopping/Seed list.md")).toBeNull();
  await expect.poll(() => app.note("Garden plan.md")).toContain("(Shopping/Seed%20order.md)");
});

test("a deleted note goes to the trash and can be restored", async ({ app, page }) => {
  await app.start();
  const before = await app.note("Garden plan.md");
  await app.treeNote("Garden plan").click({ button: "right" });
  await page.locator(".ctx button", { hasText: "Delete" }).click();
  await expect.poll(() => app.note("Garden plan.md")).toBeNull();
  expect((await app.files()).some((p) => p.startsWith(`${ROOT}/.trash/`) && p.includes("Garden plan"))).toBe(true);
  await page.locator(".sidebar-foot button", { hasText: "Trash" }).click();
  await page.locator(".trash-row", { hasText: "Garden plan" }).getByRole("button", { name: "Restore" }).click();
  await expect.poll(() => app.note("Garden plan.md")).toBe(before);
});
