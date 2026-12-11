import { expect, test, type Page } from "@playwright/test";
import { startWithEmptyList } from "./app.ts";

interface Look {
  readonly size: number;
  readonly weight: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Records the look of the flying title on the last frame of its flight. The copy exists only
 * for a short time, and a busy machine can end the flight before the test reads it. So the page
 * reads the last frame at the moment the copy appears, and then lets the flight go on. A
 * variable font can be a fraction of a weight away from the end on that frame.
 */
async function recordLastFrame(page: Page): Promise<void> {
  await page.evaluate(() => {
    // Only the text counts. The row title has an element around its text with a wider box.
    const look = (element: HTMLElement): Look => {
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
    Object.assign(window, { titleLook: look });
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLSpanElement) || node.getAttribute("aria-hidden") !== "true") {
            continue;
          }
          observer.disconnect();
          const [flight] = node.getAnimations();
          const end = flight?.effect?.getComputedTiming().endTime;
          if (flight === undefined || end === undefined) throw new Error("The title does not fly.");
          const time = flight.currentTime;
          flight.currentTime = Number(end) - 0.1;
          Object.assign(window, { lastFrame: look(node) });
          flight.currentTime = time;
        }
      }
    });
    observer.observe(document.body, { childList: true });
  });
}

/** The recorded last frame of the flight, and the look of the title where it landed. */
async function lastFrameAndTarget(page: Page, target: string) {
  await expect(page.locator("body > span[aria-hidden='true']")).toHaveCount(0);
  return page.evaluate((targetSelector) => {
    const state = window as unknown as {
      lastFrame?: Look;
      titleLook: (element: HTMLElement) => Look;
    };
    const title = [...document.querySelectorAll<HTMLElement>(targetSelector)].find(
      (element) => element.textContent === "Weekend groceries",
    );
    if (state.lastFrame === undefined || title === undefined) throw new Error("No flight.");
    return { copy: state.lastFrame, title: state.titleLook(title) };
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
  await recordLastFrame(page);
  await page.getByRole("link", { name: "Weekend groceries", exact: true }).click();
  const { copy, title } = await lastFrameAndTarget(page, "[data-screen='list'] h1");

  expect(copy).toEqual(title);
});

test("the flying title lands with the font of the row title", async ({ page }) => {
  await page.getByRole("link", { name: "Weekend groceries", exact: true }).click();
  await expect(page.locator("body > span[aria-hidden='true']")).toHaveCount(0);

  await recordLastFrame(page);
  await page.getByRole("link", { name: "Lists" }).click();
  const { copy, title } = await lastFrameAndTarget(
    page,
    "[data-screen='lists'] [data-row-id] [data-control='open']",
  );

  expect(copy).toEqual(title);
});
