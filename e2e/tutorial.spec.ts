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

test("a new device starts with a tutorial in the words of its input", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/");
  const lists = page.getByRole("list", { name: "Lists" }).getByRole("link");
  await expect(lists).toHaveText(["Getting started"]);
  await expect(lists.first()).toHaveAccessibleDescription("6 open tasks");

  await lists.first().click();
  await transitionDone(page);

  const titles = await page
    .getByRole("list", { name: "Getting started" })
    .getByRole("checkbox")
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute("aria-label")));
  expect(titles).toEqual(hasTouch ? tutorial.touch : tutorial.pointer);
});

test("the tutorial teaches by doing: its first task completes like any other", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "The check box is the way of a mouse.");
  await page.goto("/");
  await page.getByRole("link", { name: "Getting started", exact: true }).click();
  await transitionDone(page);

  await page.getByRole("checkbox", { name: tutorial.pointer[0] }).click();

  await expect(page.getByRole("checkbox", { name: tutorial.pointer[0] })).toBeChecked();
});
