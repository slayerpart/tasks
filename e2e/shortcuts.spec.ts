import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openFirstList, openLists, transitionDone } from "./app.ts";

const dialog = { name: "Keyboard shortcuts" } as const;

test("? shows the keyboard shortcuts, and Escape gives the focus back", async ({ page }) => {
  await openFirstList(page);
  await page.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type("Milk");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Edit Milk" }).focus();

  await page.keyboard.press("?");

  const shortcuts = page.getByRole("dialog", dialog);
  await expect(shortcuts).toBeVisible();
  await expect(shortcuts.getByRole("button", { name: "Close" })).toBeFocused();
  await expect(shortcuts.getByRole("region", { name: "In a list" })).toContainText("Add a task");
  await expect(shortcuts.getByRole("region", { name: "In your lists" })).toContainText(
    "Add a list",
  );
  await page.keyboard.press("Escape");
  await expect(shortcuts).toBeHidden();
  await expect(page.getByRole("button", { name: "Edit Milk" })).toBeFocused();
});

test("? also works on the lists screen, and Close closes the shortcuts", async ({ page }) => {
  await openLists(page);

  await page.keyboard.press("?");
  await page.getByRole("dialog", dialog).getByRole("button", { name: "Close" }).click();

  await expect(page.getByRole("dialog", dialog)).toBeHidden();
});

test("? is a normal character while the user types a title", async ({ page }) => {
  await openFirstList(page);
  await page.getByRole("button", { name: "Add task" }).click();

  await page.keyboard.type("Milk?");

  await expect(page.getByRole("textbox", { name: "New task" })).toHaveValue("Milk?");
  await expect(page.getByRole("dialog", dialog)).toHaveCount(0);
});

test("the arrow keys have names for screen readers", async ({ page }) => {
  await openFirstList(page);
  await page.keyboard.press("?");

  const row = page
    .getByRole("dialog", dialog)
    .getByRole("region", { name: "In a list" })
    .getByRole("term")
    .filter({ hasText: "Up arrow" })
    .first();
  await expect(row).toContainText("Down arrow");
});

test.describe("in the settings", () => {
  test("a device with a keyboard shows the shortcuts there", async ({ page, hasTouch }) => {
    test.skip(hasTouch, "A touch device has no keyboard section.");
    await openLists(page);
    await page.getByRole("link", { name: "Settings" }).click();
    await transitionDone(page);

    // With the keyboard: Safari does not focus a button on a click, so it has no focus to get back.
    await page.getByRole("button", { name: "Keyboard shortcuts" }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("dialog", dialog)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Keyboard shortcuts" })).toBeFocused();
  });

  test("a touch device has no keyboard section", async ({ page, hasTouch }) => {
    test.skip(!hasTouch, "Only a touch device hides it.");
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    await expect(page.getByRole("heading", { level: 2, name: "Keyboard" })).toHaveCount(0);
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the shortcuts have no accessibility violations in the ${colorScheme} color scheme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openFirstList(page);
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog", dialog)).toBeVisible();
    await page.waitForFunction(() => document.getAnimations().length === 0);

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
