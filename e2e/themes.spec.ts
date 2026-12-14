import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openFirstList } from "./app.ts";

const themeNames = [
  "Heat",
  "Ocean",
  "Forest",
  "Dusk",
  "Sakura",
  "Frost",
  "Neon",
  "Citrus",
  "Catppuccin",
  "Tokyo Night",
] as const;

/** Chooses the appearance in the settings, and goes back to the lists. */
async function choose(page: Page, theme: string, scheme?: "System" | "Light" | "Dark") {
  await page.goto("/settings");
  await page.getByRole("radio", { name: theme }).check();
  if (scheme !== undefined) await page.getByRole("radio", { name: scheme }).check();
  // The choice is saved on the device before the next page load reads it.
  await expect(page.getByRole("radio", { name: theme })).toBeChecked();
}

async function addTasks(page: Page, titles: readonly string[]): Promise<void> {
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox")).toHaveCount(0);
}

const body = (page: Page) => page.locator("body");

test("a chosen theme and color scheme show at once and stay after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });

  await choose(page, "Catppuccin", "Dark");

  // The Mocha base color, against the light scheme of the system, also on the browser bar.
  await expect(body(page)).toHaveCSS("background-color", "rgb(30, 30, 46)");
  await expect
    .poll(() =>
      page
        .locator('meta[name="theme-color"]')
        .evaluateAll((metas) => metas.map((meta) => meta.getAttribute("content"))),
    )
    .toEqual(["#1e1e2e", "#1e1e2e"]);
  // The tab icon in the colors of the theme, as a file of the site, which the policy allows.
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveAttribute("href", "/favicons/catppuccin-dark.svg");
  const iconResponse = await page.request.get("/favicons/catppuccin-dark.svg");
  expect(iconResponse.headers()["content-type"]).toBe("image/svg+xml");
  await page.reload();
  await expect(body(page)).toHaveCSS("background-color", "rgb(30, 30, 46)");
});

test("with System, the theme follows the color scheme of the system", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await choose(page, "Tokyo Night", "System");
  // Tokyo Night in dark.
  await expect(body(page)).toHaveCSS("background-color", "rgb(26, 27, 38)");

  await page.emulateMedia({ colorScheme: "light" });

  // Tokyo Night Day.
  await expect(body(page)).toHaveCSS("background-color", "rgb(225, 226, 231)");
});

test("the arrow keys move between the themes", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have no arrow keys.");
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Heat" }).focus();

  await page.keyboard.press("ArrowRight");

  await expect(page.getByRole("radio", { name: "Ocean" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Ocean" })).toBeFocused();
});

for (const scheme of ["light", "dark"] as const) {
  test(`the settings have no accessibility violations in the ${scheme} color scheme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/settings");
    await expect(page.getByRole("radio", { name: "Heat" })).toBeChecked();
    await page.waitForFunction(() => document.getAnimations().length === 0);

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const theme of themeNames) {
  for (const scheme of ["Light", "Dark"] as const) {
    test(`the ${theme} theme has no accessibility violations in ${scheme}`, async ({
      page,
      browserName,
      hasTouch,
    }) => {
      // The colors are the same in each browser. One browser is enough for the contrast.
      test.skip(browserName !== "chromium" || hasTouch, "Chromium on the desktop checks it.");
      await choose(page, theme, scheme);
      await openFirstList(page);
      await addTasks(page, ["Buy oat milk", "Call the landlord", "Book dentist", "Reply to Anna"]);
      await page.getByRole("checkbox", { name: "Call the landlord" }).click();
      await page.getByRole("button", { name: "Edit Reply to Anna" }).click();
      await expect(page.getByRole("textbox", { name: "Task title" })).toBeFocused();
      // Wait until all rows have settled, so axe sees the final colors.
      await page.waitForFunction(() => document.getAnimations().length === 0);

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test("the titles of open tasks and lists have the soft shadow of the theme", async ({ page }) => {
  await openFirstList(page);
  await addTasks(page, ["Milk"]);

  // A dark shadow under the white letters of Heat. A button has no shadow of its own.
  await expect(page.getByRole("button", { name: "Edit Milk" })).toHaveCSS(
    "text-shadow",
    /oklch\(0\.19 .*0px 1px 1.5px/,
  );
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.getByRole("link", { name: "Tasks", exact: true })).toHaveCSS(
    "text-shadow",
    /oklch\(0\.19 .*0px 1px 1.5px/,
  );
});
