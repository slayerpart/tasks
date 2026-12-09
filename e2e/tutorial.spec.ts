import { expect, test } from "@playwright/test";
import { transitionDone } from "./app.ts";

/** The tasks of src/model/tutorial.ts, for each kind of device. */
const tutorial = {
  touch: [
    "Swipe right to complete",
    "Swipe left to delete",
    "Tap a task to edit it",
    "Hold, then drag to reorder",
    "Pull down to add a task",
    "Pinch in for your lists",
  ],
  pointer: [
    "Hover a task, click ○ to complete",
    "Click × to delete a task",
    "Click a task to edit it",
    "Drag ≡ to reorder",
    "Press N to add a task",
    "Press Esc for your lists",
  ],
} as const;

test("a new device opens its tutorial, in the words of its input", async ({ page, hasTouch }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Getting started" })).toBeVisible();
  await transitionDone(page);
  const titles = await page
    .getByRole("list", { name: "Getting started" })
    .getByRole("checkbox")
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute("aria-label")));
  expect(titles).toEqual(hasTouch ? tutorial.touch : tutorial.pointer);
});

test("the tutorial is the only list, below it are the lists", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Getting started" })).toBeVisible();

  await page.getByRole("link", { name: "Lists" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();
  const lists = page.getByRole("list", { name: "Lists" }).getByRole("link");
  await expect(lists).toHaveText(["Getting started"]);
  await expect(lists.first()).toHaveAccessibleDescription("6 open tasks");
});

test("a new device that opens a link to the settings shows the settings", async ({ page }) => {
  await page.goto("/settings");

  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.getByRole("link", { name: "Getting started", exact: true })).toBeVisible();
});

test("after the tutorial, the next start opens the screen that the user left", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();

  await page.reload();

  await expect(page.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();
});

test("the tutorial teaches by doing: its first task completes like any other", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "The check box is the way of a mouse.");
  await page.goto("/");
  await transitionDone(page);

  await page.getByRole("checkbox", { name: tutorial.pointer[0] }).click();

  await expect(page.getByRole("checkbox", { name: tutorial.pointer[0] })).toBeChecked();
});
