import { expect, test, type Page } from "@playwright/test";
import { startWithEmptyList, transitionDone } from "./app.ts";

const listsHeading = { level: 1, name: "Lists" } as const;

async function addLists(page: Page, titles: readonly string[]): Promise<void> {
  await page.getByRole("button", { name: "Add list" }).click();
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox")).toHaveCount(0);
}

function link(page: Page, title: string) {
  return page.getByRole("link", { name: title, exact: true });
}

test.beforeEach(async ({ page }) => {
  await startWithEmptyList(page);
});

test("assistive technology sees only the new screen while the old one leaves", async ({ page }) => {
  await link(page, "Tasks").click({ noWaitAfter: true });

  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tasks");
});

test("the new screen takes input at once, while its rows still come in", async ({ page }) => {
  await link(page, "Tasks").click();

  // No wait for the animation: the button works on the first frame.
  await page.getByRole("button", { name: "Add task" }).click();

  await expect(page.getByRole("textbox", { name: "New task" })).toBeFocused();
});

test("a key at once on the new screen works", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  await link(page, "Tasks").click();

  await page.keyboard.press("n");

  await expect(page.getByRole("textbox", { name: "New task" })).toBeFocused();
});

test("the arrow keys reach the first and the last task right after a list opens", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  await link(page, "Tasks").click();
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of ["Milk", "Bread"]) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Lists" }).click();
  await link(page, "Tasks").click();

  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: "Edit Milk" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: "Edit Bread" })).toBeFocused();
});

test("going up during the open animation shows the lists, and only them", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  await link(page, "Tasks").click({ noWaitAfter: true });
  await page.keyboard.press("Escape");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lists");
  await expect(link(page, "Tasks")).toBeFocused();
  // When all animations are done, one screen is left.
  await expect(page.locator("[data-screen]")).toHaveCount(1);
});

test("the lists screen keeps its scroll position when the user comes back up", async ({ page }) => {
  await addLists(
    page,
    Array.from({ length: 20 }, (_, index) => `List ${String(index + 1)}`),
  );
  await link(page, "List 18").scrollIntoViewIfNeeded();

  // The new rows can still move into their places. A Playwright click could then scroll the
  // page before it clicks. So the page reads its place and clicks in one task.
  const scrolled = await link(page, "List 18").evaluate((element) => {
    const place = window.scrollY;
    if (element instanceof HTMLElement) element.click();
    return place;
  });
  expect(scrolled).toBeGreaterThan(200);
  await expect(page.getByRole("heading", { level: 1, name: "List 18" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("link", { name: "Lists" }).click();

  await expect(page.getByRole("heading", listsHeading)).toBeAttached();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(scrolled, 0);
  await expect(link(page, "List 18")).toBeInViewport();
});

interface Cover {
  readonly color: string;
  /** The first clip of the color, as `inset(top 0 bottom 0)`. */
  readonly from: string;
}

/**
 * Records the color that grows from an opened row: a decoration in a screen, outside its
 * content, that the move adds and removes again.
 */
async function recordCovers(page: Page): Promise<void> {
  await page.evaluate(() => {
    const covers: Cover[] = [];
    Object.assign(window, { covers });
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (
            !(node instanceof HTMLElement) ||
            node.parentElement?.dataset["screen"] === undefined
          ) {
            continue;
          }
          const animation = node.getAnimations()[0];
          const first =
            animation?.effect instanceof KeyframeEffect ? animation.effect.getKeyframes()[0] : null;
          covers.push({
            color: getComputedStyle(node).backgroundColor,
            from: typeof first?.["clipPath"] === "string" ? first["clipPath"] : "",
          });
        }
      }
    }).observe(document.body, { subtree: true, childList: true });
  });
}

function covers(page: Page): Promise<Cover[]> {
  return page.evaluate(() => (window as unknown as { covers: Cover[] }).covers);
}

/** The color of the row of the list, and its top and bottom edges. */
function rowOf(page: Page, title: string) {
  return link(page, title).evaluate((element) => {
    const surface = element.parentElement;
    const box = element.closest("li")?.getBoundingClientRect();
    return {
      color: surface === null ? "" : getComputedStyle(surface).backgroundColor,
      top: box?.top ?? 0,
      bottom: window.innerHeight - (box?.bottom ?? 0),
    };
  });
}

test("the color of an opened list grows from its row over the screen", async ({ page }) => {
  await addLists(page, ["Groceries", "Work"]);
  const row = await rowOf(page, "Work");
  await recordCovers(page);

  await link(page, "Work").click();

  await expect(page.getByRole("heading", { level: 1, name: "Work" })).toBeVisible();
  await expect.poll(() => covers(page)).toHaveLength(1);
  const [cover] = await covers(page);
  expect(cover?.color).toBe(row.color);
  expect(cover?.from).toBe(`inset(${String(row.top)}px 0px ${String(row.bottom)}px)`);
  await transitionDone(page);
  // The color is gone after the move, so the list screen has its own color again.
  await expect(page.locator("[data-screen] > div[aria-hidden]")).toHaveCount(0);
});

test("the way back up, and a reduced motion, have no growing color", async ({ page }) => {
  await addLists(page, ["Work"]);
  await recordCovers(page);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await link(page, "Work").click();
  await expect(page.getByRole("heading", { level: 1, name: "Work" })).toBeVisible();
  await transitionDone(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  await transitionDone(page);

  expect(await covers(page)).toEqual([]);
});

test("a key during the growing color ends it at once", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  await addLists(page, ["Work"]);

  const cover = page.locator("[data-screen] > div[aria-hidden]");
  await link(page, "Work").click({ noWaitAfter: true });
  await expect(cover).toHaveCount(1);

  await page.keyboard.press("ArrowDown");

  // At once, not after the time of the move.
  expect(await cover.count()).toBe(0);
});

test("with reduced motion, the rows do not move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await addLists(page, ["Groceries", "Work"]);

  await link(page, "Work").click({ noWaitAfter: true });

  const moved = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        let any = false;
        let frames = 0;
        const check = () => {
          for (const row of document.querySelectorAll("[data-row-id]")) {
            const translate = getComputedStyle(row).translate;
            if (translate !== "none" && translate !== "0px") any = true;
          }
          frames++;
          if (frames < 20) requestAnimationFrame(check);
          else resolve(any);
        };
        check();
      }),
  );
  expect(moved).toBe(false);
});

test("Cmd+Z during the move undoes exactly one change", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have no keyboard.");
  await link(page, "Tasks").click();
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of ["Milk", "Bread"]) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  // No wait for the move to end: the task screen can still be leaving.
  await page.keyboard.press("ControlOrMeta+z");

  await expect(link(page, "Tasks")).toHaveAccessibleDescription("1 open task");
});

test("the title of the list flies from its row to the screen title, and back", async ({ page }) => {
  await addLists(page, ["Groceries", "Work"]);
  const rowTitle = await link(page, "Work").boundingBox();
  if (rowTitle === null) throw new Error("The row has no layout.");
  const flying = page.locator("body > span[aria-hidden='true']", { hasText: "Work" });

  await link(page, "Work").click({ noWaitAfter: true });

  // It starts at the row: the first frame of its flight. Its copy is gone when it has
  // landed on the screen title.
  const startY = await flying.evaluate((copy) => {
    const first = copy.getAnimations()[0]?.effect;
    const transform = first instanceof KeyframeEffect ? first.getKeyframes()[0]?.["transform"] : "";
    return Number(/translate\([^,]+,\s*(-?[\d.]+)px/.exec(String(transform))?.[1]);
  });
  expect(Math.abs(startY - rowTitle.y)).toBeLessThan(rowTitle.height);
  await expect(flying).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Work" })).toHaveCSS("opacity", "1");

  await page.getByRole("link", { name: "Lists" }).click({ noWaitAfter: true });
  await expect(flying).toHaveCount(1);
  await expect(flying).toHaveCount(0);
  await expect(link(page, "Work")).toHaveCSS("opacity", "1");
});

/**
 * Where to tap a row that still comes in: the center of its control, once the row is visible
 * enough to aim at. The row is still on its way.
 */
async function aimWhileComingIn(page: Page, name: string): Promise<{ x: number; y: number }> {
  const point = await page.waitForFunction(
    (label) => {
      const controls = document.querySelectorAll<HTMLElement>(
        "[data-phase='enter'] [data-row-id] :is(a, button)",
      );
      const control = [...controls].find(
        (element) => element.getAttribute("aria-label") === label || element.textContent === label,
      );
      const row = control?.closest<HTMLElement>("[data-row-id]");
      if (control === undefined || row === null || row === undefined) return null;
      const style = getComputedStyle(row);
      if (Number(style.opacity) < 0.5 || style.translate === "none") return null;
      const box = control.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    },
    name,
    { polling: "raf" },
  );
  const value = await point.jsonValue();
  if (value === null) throw new Error(`The row of ${name} did not come in.`);
  return value;
}

/**
 * Taps a moving row, and tells if the click went to the element that the press hit. The test
 * reads the place a few frames before the press, so the press can hit a little off the aim.
 * What counts for the user is that the click reaches what the finger pressed.
 */
async function tapWhileComingIn(page: Page, hasTouch: boolean, name: string): Promise<boolean> {
  await page.evaluate(() => {
    const body = document.body;
    delete body.dataset["clickOnPressed"];
    const press = (event: Event) => {
      if (event.target instanceof HTMLElement) event.target.dataset["pressed"] = "";
    };
    const click = (event: Event) => {
      const hit = event.target instanceof HTMLElement && event.target.hasAttribute("data-pressed");
      body.dataset["clickOnPressed"] = String(hit);
    };
    window.addEventListener("pointerdown", press, { capture: true, once: true });
    window.addEventListener("click", click, { capture: true, once: true });
  });
  const point = await aimWhileComingIn(page, name);
  if (hasTouch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y, { delay: 80 });
  await expect(page.locator("body[data-click-on-pressed]")).toHaveCount(1);
  return (await page.locator("body").getAttribute("data-click-on-pressed")) === "true";
}

test("a tap on a list that still comes in reaches that list", async ({ page, hasTouch }) => {
  await addLists(page, ["Work", "Home", "Garden"]);
  await link(page, "Garden").click();
  await expect(page.locator("[data-phase]")).toHaveCount(0);

  // The lists move far as they come in, more than the height of a row.
  await page.getByRole("link", { name: "Lists" }).click({ noWaitAfter: true });

  expect(await tapWhileComingIn(page, hasTouch, "Tasks")).toBe(true);
});

test("a tap on a task that still comes in reaches that task", async ({ page, hasTouch }) => {
  await link(page, "Tasks").click();
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of ["Milk", "Bread", "Eggs", "Butter"]) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.locator("[data-phase]")).toHaveCount(0);

  await link(page, "Tasks").click({ noWaitAfter: true });

  expect(await tapWhileComingIn(page, hasTouch, "Edit Eggs")).toBe(true);
});
