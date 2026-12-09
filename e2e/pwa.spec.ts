import { expect, test, type Page } from "@playwright/test";
import { changesSaved, openLists } from "./app.ts";

test.use({ serviceWorkers: "allow" });

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "Playwright controls service workers only in Chromium.");
});

/** Opens the app and waits until its service worker controls the page. */
async function openWithWorker(page: Page): Promise<void> {
  await openLists(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The first page load ran without the worker. The next one runs through it.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

test("the app has a manifest with icons, so it can be installed", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBe("/manifest.webmanifest");

  const manifest = (await (await request.get("/manifest.webmanifest")).json()) as {
    name: string;
    display: string;
    icons: { src: string; purpose?: string }[];
  };
  expect(manifest).toMatchObject({ name: "Tasks", display: "standalone" });
  expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  for (const icon of [...manifest.icons, { src: "/icons/apple-touch-icon.png" }]) {
    const response = await request.get(icon.src);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

test("the app starts without a network, with its lists", async ({ page, context }) => {
  await openWithWorker(page);
  await page.getByRole("button", { name: "Add list" }).click();
  await page.keyboard.type("Groceries");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Groceries", exact: true })).toBeVisible();
  await changesSaved(page);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Groceries", exact: true })).toBeVisible();

  // A list opens offline, too: each path of the app gets the cached page.
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await context.setOffline(false);
});
