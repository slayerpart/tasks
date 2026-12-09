import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { deleteTask, toggleTask } from "./gestures.ts";
import { openFirstList } from "./app.ts";

async function addTasks(page: Page, titles: readonly string[]): Promise<void> {
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  // The closed draft fades out. Playwright still finds it, because it ignores `inert`.
  await expect(page.getByRole("textbox")).toHaveCount(0);
}

/** Reads the task rows at this moment, without waiting for animations. */
function readTasks(page: Page): Promise<{ title: string; done: boolean }[]> {
  return page
    .getByRole("list", { name: "Tasks" })
    .getByRole("checkbox")
    .evaluateAll((boxes) =>
      boxes
        .filter((box): box is HTMLInputElement => box instanceof HTMLInputElement)
        .map((box) => ({ title: box.getAttribute("aria-label") ?? "", done: box.checked })),
    );
}

async function expectTasks(page: Page, expected: { title: string; done: boolean }[]) {
  await expect.poll(() => readTasks(page)).toEqual(expected);
}

test.beforeEach(async ({ page }) => {
  await openFirstList(page);
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
});

test("adds, completes, reorders and deletes tasks, and keeps them after a reload", async ({
  page,
  hasTouch,
}) => {
  await addTasks(page, ["Milk", "Bread", "Eggs", "Tea"]);
  await toggleTask(page, hasTouch, "Bread");
  await page.getByRole("button", { name: "Edit Tea" }).focus();
  await page.keyboard.press("Alt+ArrowUp");
  await deleteTask(page, hasTouch, "Milk");

  const expected = [
    { title: "Tea", done: false },
    { title: "Eggs", done: false },
    { title: "Bread", done: true },
  ];
  await expectTasks(page, expected);

  await page.reload();
  await expectTasks(page, expected);
});

test("renames a task", async ({ page }) => {
  await addTasks(page, ["Milk"]);

  await page.getByRole("button", { name: "Edit Milk" }).click();
  await page.getByRole("textbox", { name: "Task title" }).fill("Oat milk");
  await page.getByRole("textbox", { name: "Task title" }).press("Escape");
  await expectTasks(page, [{ title: "Milk", done: false }]);

  await page.getByRole("button", { name: "Edit Milk" }).click();
  await page.getByRole("textbox", { name: "Task title" }).fill("Oat milk");
  await page.getByRole("heading", { name: "Tasks" }).click();
  await expectTasks(page, [{ title: "Oat milk", done: false }]);
});

test("acts on input at once while rows are still animating", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await addTasks(page, ["Milk", "Bread", "Eggs"]);
  await page.getByRole("button", { name: "Edit Milk" }).focus();
  // From here, time moves only when the test advances it. On a busy machine,
  // a real clock can let the spring finish before the test reads the transform.
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);

  // Milk stays in its place for 280 ms, then starts its move to the bottom. The focus is on
  // Bread now, and the next key acts during that animation.
  await page.keyboard.press("x");
  await page.clock.runFor(280 + 50);
  await page.keyboard.press("x");
  const tasksDuringAnimation = await readTasks(page);
  const milkTransform = await page
    .getByRole("listitem")
    .filter({ has: page.getByRole("checkbox", { name: "Milk" }) })
    .evaluate((row) => getComputedStyle(row).transform);

  // Bread stays in its place for now.
  expect(tasksDuringAnimation).toEqual([
    { title: "Bread", done: true },
    { title: "Eggs", done: false },
    { title: "Milk", done: true },
  ]);
  expect(milkTransform).not.toBe("none");
});

test("a completed task stays in its place for a moment, then moves below the open tasks", async ({
  page,
}) => {
  await page.clock.install();
  await page.reload();
  await addTasks(page, ["Milk", "Bread", "Eggs"]);
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);

  // A swipe needs real time, so the test uses the check box, which is there on every device.
  await page.getByRole("checkbox", { name: "Bread" }).dispatchEvent("click");
  await page.clock.runFor(200);
  expect(await readTasks(page)).toEqual([
    { title: "Milk", done: false },
    { title: "Bread", done: true },
    { title: "Eggs", done: false },
  ]);

  await page.clock.runFor(100);
  expect(await readTasks(page)).toEqual([
    { title: "Milk", done: false },
    { title: "Eggs", done: false },
    { title: "Bread", done: true },
  ]);
});

test("a completed task moves down under the open tasks, not over them", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await addTasks(page, ["Milk", "Bread", "Eggs"]);
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);

  await page.getByRole("checkbox", { name: "Milk" }).dispatchEvent("click");
  // The hold ends, and Milk is on its way down, over the place of Bread or Eggs.
  await page.clock.runFor(280 + 60);
  const milk = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("checkbox", { name: "Milk" }) });
  const hit = await milk.evaluate((row) => {
    const box = row.getBoundingClientRect();
    const element = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return {
      moving: getComputedStyle(row).transform !== "none",
      on: element?.closest("li")?.querySelector("input")?.getAttribute("aria-label") ?? null,
    };
  });

  expect(hit.moving).toBe(true);
  expect(["Bread", "Eggs"]).toContain(hit.on);
});

test("a mark tells that a completed task went below the bottom edge", async ({
  page,
  hasTouch,
}) => {
  const width = page.viewportSize()?.width ?? 390;
  await page.setViewportSize({ width, height: 420 });
  await addTasks(page, ["A", "B", "C", "D", "E", "F", "G", "H"]);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(page.getByText("↓ Completed")).toHaveCount(0);

  await toggleTask(page, hasTouch, "A");

  await expect(page.getByText("↓ Completed")).toBeVisible();
  await expect(page.getByText("↓ Completed")).toHaveCount(0);
});

test("no mark shows when the completed task stays in view", async ({ page, hasTouch }) => {
  await addTasks(page, ["A", "B"]);

  await toggleTask(page, hasTouch, "A");

  await expectTasks(page, [
    { title: "B", done: false },
    { title: "A", done: true },
  ]);
  await page.waitForTimeout(300);
  await expect(page.getByText("↓ Completed")).toHaveCount(0);
});

test("X completes one task after the other", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Phones have no keyboard shortcuts.");
  await addTasks(page, ["Milk", "Bread", "Eggs", "Tea"]);
  await page.getByRole("button", { name: "Edit Milk" }).focus();

  await page.keyboard.press("x");
  await page.keyboard.press("x");
  await page.keyboard.press("x");

  await expectTasks(page, [
    { title: "Tea", done: false },
    { title: "Eggs", done: true },
    { title: "Bread", done: true },
    { title: "Milk", done: true },
  ]);
  await expect(page.getByRole("button", { name: "Edit Tea" })).toBeFocused();
});

test("completing the last open task shows that all tasks are done, also after a reload", async ({
  page,
  hasTouch,
}) => {
  // The visible text. Screen readers also hear it from the live region.
  const allDone = page
    .getByText("All done", { exact: true })
    .and(page.locator(":not([role='status'] *)"));
  await addTasks(page, ["Milk", "Bread"]);
  await toggleTask(page, hasTouch, "Milk");
  await expect(allDone).toHaveCount(0);

  await toggleTask(page, hasTouch, "Bread");

  await expect(allDone).toBeVisible();
  await expect(page.getByRole("list", { name: "Tips" }).getByRole("listitem")).toHaveCount(0);

  await page.reload();
  await expect(allDone).toBeVisible();
});

test("a row that leaves cannot be reached during its exit animation", async ({
  page,
  hasTouch,
}) => {
  await addTasks(page, ["Milk", "Bread"]);
  await page.getByRole("button", { name: "Add task" }).click();
  // The exit animations are short. On a busy machine they can end before the test reads the
  // page. So the page itself tries to focus the controls of each row as it starts to leave.
  await page.evaluate(() => {
    const attempts: { control: string; focused: boolean }[] = [];
    Object.assign(window, { focusAttempts: attempts });
    new MutationObserver((records) => {
      for (const { target } of records) {
        if (!(target instanceof HTMLElement) || !target.hasAttribute("inert")) continue;
        for (const control of target.querySelectorAll<HTMLElement>("input, textarea")) {
          control.focus();
          attempts.push({
            control: control.getAttribute("aria-label") ?? control.tagName,
            focused: document.activeElement === control,
          });
        }
      }
    }).observe(document.body, { subtree: true, attributeFilter: ["inert"] });
  });
  await page.keyboard.press("Escape");
  await deleteTask(page, hasTouch, "Milk");

  await expect
    .poll(() =>
      page.evaluate(() =>
        "focusAttempts" in window && Array.isArray(window.focusAttempts)
          ? (window.focusAttempts as unknown[])
          : [],
      ),
    )
    .toEqual([
      { control: "New task", focused: false },
      { control: "Milk", focused: false },
    ]);
});

test("text cannot be selected outside text fields, like in a native app", async ({ page }) => {
  await addTasks(page, ["Milk"]);
  const heading = await page.getByRole("heading", { name: "Tasks" }).boundingBox();
  const title = await page.getByRole("button", { name: "Edit Milk" }).boundingBox();
  if (heading === null || title === null) throw new Error("The page has no layout.");

  await page.mouse.move(heading.x + 2, heading.y + heading.height / 2);
  await page.mouse.down();
  await page.mouse.move(title.x + title.width - 2, title.y + title.height / 2, { steps: 8 });
  await page.mouse.up();

  expect(await page.evaluate(() => document.getSelection()?.toString() ?? "")).toBe("");
});

test("text in a text field can still be selected", async ({ page }) => {
  await addTasks(page, ["Milk"]);
  await page.getByRole("button", { name: "Edit Milk" }).click();
  const field = page.getByRole("textbox", { name: "Task title" });

  await field.selectText();

  expect(
    await field.evaluate((input) =>
      input instanceof HTMLTextAreaElement ? [input.selectionStart, input.selectionEnd] : [],
    ),
  ).toEqual([0, 4]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("moves rows without a transform animation", async ({ page }) => {
    await addTasks(page, ["Milk", "Bread", "Eggs"]);
    await page.getByRole("button", { name: "Edit Milk" }).focus();

    await page.keyboard.press("Alt+ArrowDown");
    const transform = await page
      .getByRole("listitem")
      .filter({ has: page.getByRole("checkbox", { name: "Milk" }) })
      .evaluate((row) => getComputedStyle(row).transform);

    expect(transform).toBe("none");
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} color scheme`, () => {
    test.use({ colorScheme });

    test("has no accessibility violations with open, completed and edited tasks", async ({
      page,
      hasTouch,
    }) => {
      const titles = ["Buy oat milk", "Call the landlord", "Book dentist", "Reply to Anna"];
      await addTasks(page, [...titles, "Water the plants", "Renew passport", "Pick up parcel"]);
      await toggleTask(page, hasTouch, "Call the landlord");
      await page.getByRole("button", { name: "Edit Pick up parcel" }).click();
      await expect(page.getByRole("textbox", { name: "Task title" })).toBeFocused();
      // Wait until all rows have settled, so axe sees the final colors.
      await page.waitForFunction(() => document.getAnimations().length === 0);

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  });
}

test("N still adds a task after the last task is deleted with the keyboard", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Phones have no keyboard shortcuts.");
  await addTasks(page, ["Milk"]);
  await page.getByRole("button", { name: "Edit Milk" }).focus();

  await page.keyboard.press("Delete");
  // The row is inert while it leaves, so the browser takes the focus away from it.
  await expect(page.getByRole("button", { name: "Edit Milk" })).toHaveCount(0);
  await page.keyboard.press("n");

  await expect(page.getByRole("textbox", { name: "New task" })).toBeFocused();
});
