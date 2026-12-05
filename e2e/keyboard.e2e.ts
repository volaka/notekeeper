import { expect, test } from "./fixtures";

// Newer Chromium returns a promise from scrollIntoView. An effect that passed it on to React once
// crashed the app, so every engine is made to behave that way here.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const original = Element.prototype.scrollIntoView;
    (Element.prototype as any).scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
      original.call(this, arg);
      return Promise.resolve();
    };
  });
});

test("the command palette can be walked with the keyboard", async ({ app, page }) => {
  await app.start();
  await expect(app.editor()).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Shift+P");
  const input = page.getByPlaceholder("Run a command…");
  for (const key of ["ArrowDown", "ArrowDown", "ArrowUp"]) await input.press(key);
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(app.editor()).toBeVisible();
});

test("the quick switcher opens another note", async ({ app, page }) => {
  await app.start();
  await expect(app.editor()).toBeVisible();
  await page.keyboard.press("ControlOrMeta+p");
  await page.keyboard.type("Seed");
  await page.keyboard.press("Enter");
  await expect(app.editor()).toContainText("Runner beans");
  await expect(page.locator(".tab")).toHaveCount(2);
});
