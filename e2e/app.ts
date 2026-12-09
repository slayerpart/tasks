import { expect, type Page } from "@playwright/test";

/** The number of changes on the device that wait for the server. */
function waitingChanges(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("tasks");
        open.onerror = () => {
          reject(open.error ?? new Error("Could not open the database."));
        };
        open.onsuccess = () => {
          const request = open.result.transaction("outbox").objectStore("outbox").count();
          request.onsuccess = () => {
            open.result.close();
            resolve(request.result);
          };
        };
      }),
  );
}

/**
 * The number of waiting changes once the device has saved all changes so far. The device saves
 * one change after the other, so the number stops growing when it is done.
 */
async function savedChanges(page: Page): Promise<number> {
  let last = await waitingChanges(page);
  for (;;) {
    await page.waitForTimeout(200);
    const now = await waitingChanges(page);
    if (now === last) return now;
    last = now;
  }
}

/** Waits until the device has saved all changes so far, for example before a reload. */
export async function changesSaved(page: Page): Promise<void> {
  await savedChanges(page);
}

/**
 * Opens the app on the lists screen. A new device starts in its tutorial, the level below, so
 * the app then goes up.
 */
export async function openLists(page: Page): Promise<void> {
  await page.goto("/");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
  if ((await heading.textContent()) !== "Lists") {
    await page.getByRole("link", { name: "Lists" }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();
  await transitionDone(page);
}

/**
 * Opens the app on a new device, and turns its tutorial into one empty list "Tasks": the start
 * that most tests need. `tutorial.spec.ts` tests the tutorial itself. The reload at the end
 * clears the undo toast and the undo history of these steps.
 */
export async function startWithEmptyList(page: Page): Promise<void> {
  await openLists(page);
  const tutorial = page
    .getByRole("list", { name: "Lists" })
    .getByRole("link", { name: "Getting started", exact: true });
  await expect(tutorial).toBeVisible();
  const before = await savedChanges(page);
  const actions = page.getByRole("button", { name: "Actions for Getting started" });
  // With a mouse, the menu button of a row shows on hover.
  if (!(await actions.isVisible())) await tutorial.hover();
  await actions.click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Add list" }).click();
  await page.keyboard.type("Tasks");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  // The device must have saved both changes before the reload.
  await expect.poll(() => waitingChanges(page)).toBe(before + 2);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();
}

/** Opens the app on a new device and opens its first list, an empty list "Tasks". */
export async function openFirstList(page: Page): Promise<void> {
  await startWithEmptyList(page);
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  await transitionDone(page);
}

/**
 * Waits until the screens have stopped moving, so a test sees final places and colors.
 * Tests for input during a move are in `transition.spec.ts`.
 */
export async function transitionDone(page: Page): Promise<void> {
  await expect(page.locator("[data-phase]")).toHaveCount(0);
}
