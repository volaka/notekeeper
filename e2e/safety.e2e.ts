import { expect, ROOT, test } from "./fixtures";

const slowSave = { notesPath: ROOT, lastNote: `${ROOT}/Garden plan.md`, autosaveMs: 10000 };

test("says when a save fails, and saves once the disk works again", async ({ app }) => {
  await app.start();
  await app.failWrites(true);
  await app.typeAfter("Spring", " one");
  await expect(app.status()).toContainText("Save failed");
  await app.failWrites(false);
  await app.page.keyboard.type(" two");
  await expect.poll(() => app.note("Garden plan.md")).toContain("# Spring one two");
});

test("reloads a note that another program changed", async ({ app }) => {
  await app.start();
  await expect(app.editor()).toContainText("Mend the fence.");
  await app.page.waitForTimeout(300);
  await app.changeOutside("Garden plan.md", "# Changed elsewhere\n");
  await expect(app.editor()).toContainText("Changed elsewhere");
});

test("asks before overwriting an outside change with unsaved edits", async ({ app, page }) => {
  await app.start({ config: slowSave });
  await app.typeAfter("Spring", " mine");
  await app.changeOutside("Garden plan.md", "# Theirs\n");
  await expect(page.locator(".banner")).toContainText("This note changed on disk.");
  expect(await app.note("Garden plan.md")).toBe("# Theirs\n");
  await page.getByRole("button", { name: "Keep mine" }).click();
  await expect.poll(() => app.note("Garden plan.md")).toContain("# Spring mine");
});
