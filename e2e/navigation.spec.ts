import { expect, test, type Page } from "@playwright/test";
import { openFirstList, startWithEmptyList } from "./app.ts";

const listsHeading = { level: 1, name: "Lists" } as const;

test("the Lists link goes back to the lists screen, which shows the new count", async ({
  page,
}) => {
  await openFirstList(page);
  await page.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type("Milk");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Lists" }).click();

  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Tasks", exact: true })).toHaveAccessibleDescription(
    "1 open task",
  );
});

test("browser back goes up, and browser forward opens the list again", async ({ page }) => {
  await openFirstList(page);
  const listUrl = page.url();

  await page.goBack();
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();

  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  expect(page.url()).toBe(listUrl);
});

test("the app opens the screen that the user left last, with the lists screen below", async ({
  page,
}) => {
  await openFirstList(page);

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  await expect(page.getByRole("link", { name: "Tasks", exact: true })).toBeFocused();

  await page.goto("/");
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
});

test("a reload keeps the open list", async ({ page }) => {
  await openFirstList(page);

  await page.reload();

  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
});

test("an unknown list shows the lists screen", async ({ page }) => {
  await page.goto("/lists/unknown");

  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("Enter on a focused list opens it", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  await startWithEmptyList(page);
  // WebKit, as Safari, moves to links with Tab only when the user turns it on.
  await page.getByRole("link", { name: "Tasks", exact: true }).focus();

  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
});

/** True when the focus is on the screen with this title and the screen shows no focus ring. */
function screenFocusIsHidden(page: Page, title: string): Promise<boolean> {
  return page.evaluate((name) => {
    const screen = document.activeElement;
    const heading = screen?.querySelector("h1");
    return (
      screen?.tagName === "SECTION" &&
      heading?.textContent === name &&
      !screen.matches(":focus-visible") &&
      getComputedStyle(heading).outlineStyle === "none"
    );
  }, title);
}

test("after a page load, the screen has the focus without a focus ring", async ({ page }) => {
  // A new device starts in its tutorial.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Getting started" })).toBeVisible();
  expect(await screenFocusIsHidden(page, "Getting started")).toBe(true);

  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  expect(await screenFocusIsHidden(page, "Settings")).toBe(true);

  await openFirstList(page);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  expect(await screenFocusIsHidden(page, "Tasks")).toBe(true);

  await page.getByRole("link", { name: "Lists" }).click();
  await page.reload();
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  expect(await screenFocusIsHidden(page, "Lists")).toBe(true);
});

test("after a page load, a keyboard user sees the focus ring again", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  // The helper ends with a page load.
  await startWithEmptyList(page);

  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("link", { name: "Tasks", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).not.toHaveCSS(
    "outline-style",
    "none",
  );
});
