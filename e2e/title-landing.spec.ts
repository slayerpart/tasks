import { expect, test, type Page } from "@playwright/test";
import { startWithEmptyList } from "./app.ts";

/**
 * The look of the flying title "Weekend groceries" on its last frame, and of the real title
 * where it lands. The flight stops just before its end, so the copy is still there. A variable
 * font can be a fraction of a weight away from the end on that frame.
 */
async function lastFrameAndTarget(page: Page, target: string) {
  const copy = page.locator("body > span[aria-hidden='true']");
  await expect(copy).toHaveCount(1);
  return copy.evaluate((flying, targetSelector) => {
    const title = [...document.querySelectorAll<HTMLElement>(targetSelector)].find(
      (element) => element.textContent === "Weekend groceries",
    );
    if (!(flying instanceof HTMLElement) || title === undefined) throw new Error("No flight.");
    for (const animation of flying.getAnimations()) {
      animation.pause();
      const end = animation.effect?.getComputedTiming().endTime;
      animation.currentTime = Number(end) - 0.1;
    }
    // Only the text counts. The row title has an element around its text with a wider box.
    const look = (element: HTMLElement) => {
      const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode();
      if (text === null) throw new Error("The title has no text.");
      const range = document.createRange();
      range.selectNodeContents(text);
      const box = range.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        size: Math.round(parseFloat(style.fontSize)),
        weight: Math.round(Number(style.fontWeight)),
        left: Math.round(box.left),
        top: Math.round(box.top),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    };
    return { copy: look(flying), title: look(title) };
  }, target);
}

test.beforeEach(async ({ page }) => {
  await startWithEmptyList(page);
  await page.getByRole("button", { name: "Add list" }).click();
  await page.keyboard.type("Weekend groceries");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
});

test("the flying title lands with the font of the screen title", async ({ page }) => {
  await page
    .getByRole("link", { name: "Weekend groceries", exact: true })
    .click({ noWaitAfter: true });
  const { copy, title } = await lastFrameAndTarget(page, "[data-screen='list'] h1");

  expect(copy).toEqual(title);
});

test("the flying title lands with the font of the row title", async ({ page }) => {
  await page.getByRole("link", { name: "Weekend groceries", exact: true }).click();
  await expect(page.locator("body > span[aria-hidden='true']")).toHaveCount(0);

  await page.getByRole("link", { name: "Lists" }).click({ noWaitAfter: true });
  const { copy, title } = await lastFrameAndTarget(
    page,
    "[data-screen='lists']:not([data-phase='leave']) [data-row-id] [data-control='open']",
  );

  expect(copy).toEqual(title);
});
