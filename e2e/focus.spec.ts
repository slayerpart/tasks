import { expect, test, type Page } from "@playwright/test";
import { openFirstList } from "./app.ts";
import { swipe } from "./gestures.ts";

/** The focused element and whether it shows the focus ring. */
function focusRing(page: Page): Promise<{ label: string | null; ring: boolean }> {
  return page.evaluate(() => {
    const element = document.activeElement;
    return {
      label: element?.getAttribute("aria-label") ?? null,
      ring: element?.matches(":focus-visible") ?? false,
    };
  });
}

async function addTasks(page: Page, titles: readonly string[]): Promise<void> {
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
}

test.beforeEach(async ({ page }) => {
  await openFirstList(page);
});

test("after typing on a phone, a swipe moves the focus without a ring", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, "Only touch screens type on a screen keyboard and swipe.");
  await addTasks(page, ["Milk", "Bread", "Eggs"]);
  // A phone user ends the new task with a tap on the free space.
  await page.getByRole("heading", { level: 1 }).tap();
  await page.getByRole("button", { name: "Edit Bread" }).tap();
  await page.keyboard.type(" rolls");
  await page.keyboard.press("Enter");

  await swipe(page.getByRole("button", { name: "Edit Eggs" }), -160);

  // The focus goes to the task above the deleted last task, as the keyboard needs it, but shows
  // no ring: the user did not choose that row.
  await expect.poll(() => focusRing(page)).toEqual({ label: "Edit Bread rolls", ring: false });
});

test("with the keyboard, the focus that moves after a delete shows the ring", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Phones have no Delete key.");
  await addTasks(page, ["Milk", "Bread"]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Edit Milk" }).focus();
  await page.keyboard.press("ArrowDown");

  await page.keyboard.press("Delete");

  await expect.poll(() => focusRing(page)).toEqual({ label: "Edit Milk", ring: true });
});

test("a click moves the focus without a ring", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "The delete button is the way of a mouse.");
  await addTasks(page, ["Milk", "Bread"]);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Delete Bread" }).click();

  await expect.poll(() => focusRing(page)).toEqual({ label: "Edit Milk", ring: false });
});
