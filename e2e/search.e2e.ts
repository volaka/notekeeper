import { expect, test } from "./fixtures";

test("search finds a note and keeps the match highlighted in it", async ({ app, page }) => {
  await app.start();
  await page.locator(".search input").fill("fence");
  await page.locator(".result", { hasText: "Garden plan" }).click();
  await expect(page.locator(".search-hit")).toHaveText("fence");
  await page.waitForTimeout(800); // plugins that run after the first paint must not drop it
  await expect(page.locator(".search-hit")).toHaveText("fence");
});

test("search says when nothing matches", async ({ app, page }) => {
  await app.start();
  await page.locator(".search input").fill("pineapple");
  await expect(page.getByText("No matches.")).toBeVisible();
});
