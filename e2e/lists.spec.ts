import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { startWithEmptyList, transitionDone } from "./app.ts";
import { longPressDrag, pull, spreadApart, swipe } from "./gestures.ts";

const listsHeading = { level: 1, name: "Lists" } as const;

async function addLists(page: Page, titles: readonly string[]): Promise<void> {
  await page.getByRole("button", { name: "Add list" }).click();
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  // The closed draft fades out. Playwright still finds it, because it ignores `inert`.
  await expect(page.getByRole("textbox")).toHaveCount(0);
}

/** Opens a list, adds tasks to it, and goes back to the lists screen. */
async function addTasksTo(page: Page, list: string, titles: readonly string[]): Promise<void> {
  await link(page, list).click();
  await page.getByRole("button", { name: "Add task" }).click();
  for (const title of titles) {
    await page.keyboard.type(title);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Lists" }).click();
  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
}

function link(page: Page, title: string) {
  return page.getByRole("list", { name: "Lists" }).getByRole("link", { name: title, exact: true });
}

/** The lists in order, with the number of open tasks and the progress of each. */
function readLists(page: Page): Promise<string[]> {
  return page
    .getByRole("list", { name: "Lists" })
    .getByRole("link")
    .evaluateAll((links) =>
      links
        // A list that leaves stays in the page during its exit animation.
        .filter((element) => element.closest("[inert]") === null)
        .map((element) => {
          const id = element.getAttribute("aria-describedby") ?? "";
          return `${element.textContent}: ${document.getElementById(id)?.textContent ?? ""}`;
        }),
    );
}

function toast(page: Page) {
  return page.getByRole("status").filter({ has: page.getByRole("button", { name: "Undo" }) });
}

test.beforeEach(async ({ page }) => {
  await startWithEmptyList(page);
});

test.describe("on touch", () => {
  test.beforeEach(({ hasTouch }) => {
    test.skip(!hasTouch, "Mouse and keyboard users have the menu of each list.");
  });

  test("a swipe right completes all open tasks of a list and does not open it", async ({
    page,
  }) => {
    await addTasksTo(page, "Tasks", ["Milk", "Bread"]);

    await swipe(link(page, "Tasks"), 160);

    await expect.poll(() => readLists(page)).toEqual(["Tasks: 0 open tasks, 2 of 2 done"]);
    await expect(page.getByRole("heading", listsHeading)).toBeVisible();
    await expect(toast(page)).toContainText("Completed 2 tasks in “Tasks”");
    await toast(page).getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => readLists(page)).toEqual(["Tasks: 2 open tasks"]);
  });

  test("a swipe left deletes a list, and Undo brings it back", async ({ page }) => {
    await addLists(page, ["Groceries"]);

    await swipe(link(page, "Groceries"), -160);

    await expect.poll(() => readLists(page)).toEqual(["Tasks: 0 open tasks"]);
    await expect(toast(page)).toContainText("Deleted “Groceries”");
    await toast(page).getByRole("button", { name: "Undo" }).click();
    await expect
      .poll(() => readLists(page))
      .toEqual(["Groceries: 0 open tasks", "Tasks: 0 open tasks"]);
  });

  test("a long press picks a list up, and a drag moves it without opening it", async ({ page }) => {
    await addLists(page, ["Groceries", "Work"]);
    const rowHeight = (await page.getByRole("listitem").first().boundingBox())?.height ?? 0;

    await longPressDrag(link(page, "Groceries"), rowHeight * 2);

    await expect
      .poll(() => readLists(page))
      .toEqual(["Work: 0 open tasks", "Tasks: 0 open tasks", "Groceries: 0 open tasks"]);
    await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  });

  test("a pull down adds a list at the top", async ({ page }) => {
    await pull(link(page, "Tasks"), 140);
    await expect(page.getByRole("textbox", { name: "New list" })).toBeFocused();
    await page.keyboard.type("Groceries");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");

    await expect
      .poll(() => readLists(page))
      .toEqual(["Groceries: 0 open tasks", "Tasks: 0 open tasks"]);
  });

  test("a swipe right on a list without open tasks changes nothing and tells why", async ({
    page,
  }) => {
    await swipe(link(page, "Tasks"), 160);

    await expect(page.getByText("“Tasks” has no open tasks")).toBeAttached();
    await expect(toast(page)).toHaveCount(0);
  });

  test("a tap below the lists adds a list at the end", async ({ page }) => {
    const viewport = page.viewportSize();
    if (viewport === null) throw new Error("The page has no viewport.");

    await page.touchscreen.tap(viewport.width / 2, viewport.height - 60);
    await expect(page.getByRole("textbox", { name: "New list" })).toBeFocused();
    await page.keyboard.type("Groceries");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");

    await expect
      .poll(() => readLists(page))
      .toEqual(["Tasks: 0 open tasks", "Groceries: 0 open tasks"]);
  });

  test("spreading two lists apart adds a list between them", async ({ page }) => {
    await addLists(page, ["Groceries"]);

    await spreadApart(link(page, "Groceries"), link(page, "Tasks"), 120);
    await expect(page.getByRole("textbox", { name: "New list" })).toBeFocused();
    await page.keyboard.type("Work");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");

    await expect
      .poll(() => readLists(page))
      .toEqual(["Groceries: 0 open tasks", "Work: 0 open tasks", "Tasks: 0 open tasks"]);
  });

  test("a tap opens a list", async ({ page }) => {
    await link(page, "Tasks").tap();

    await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  });
});

test("the menu of a list renames it", async ({ page }) => {
  if (!(await page.getByRole("button", { name: "Actions for Tasks" }).isVisible())) {
    await link(page, "Tasks").hover();
  }
  await page.getByRole("button", { name: "Actions for Tasks" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "List title" }).fill("Home");
  await page.keyboard.press("Enter");

  await expect.poll(() => readLists(page)).toEqual(["Home: 0 open tasks"]);
  await expect(link(page, "Home")).toBeFocused();
});

test("a rest of the mouse between two lists opens a gap, and a click adds a list there", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Touch screens spread two fingers instead.");
  await addLists(page, ["Groceries"]);
  const rows = page.getByRole("list", { name: "Lists" }).getByRole("listitem");
  // The rows move into their places after the new list. The line is there only after that.
  await expect
    .poll(async () => {
      const [first, second] = await rows.evaluateAll((items) =>
        items.slice(0, 2).map((item) => item.getBoundingClientRect()),
      );
      return first !== undefined && second !== undefined && Math.round(second.top - first.bottom);
    })
    .toBe(0);
  const row = await rows.first().boundingBox();
  if (row === null) throw new Error("The row has no layout.");
  const line = { x: row.x + row.width / 2, y: row.y + row.height };

  await page.mouse.move(line.x, line.y);
  // The gap opens after a short rest. A slow machine needs longer, so the test waits for it.
  const gap = page.getByText("+ Add list", { exact: true });
  await expect(gap).toBeVisible();
  await gap.click();
  await expect(page.getByRole("textbox", { name: "New list" })).toBeFocused();
  await page.keyboard.type("Work");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");

  await expect
    .poll(() => readLists(page))
    .toEqual(["Groceries: 0 open tasks", "Work: 0 open tasks", "Tasks: 0 open tasks"]);
});

/** The number that the row of the list shows. Screen readers get it from the description. */
function visibleCount(page: Page, title: string): Promise<string> {
  return link(page, title).evaluate((element) => element.nextElementSibling?.textContent ?? "");
}

test("a list without open tasks shows no number, but screen readers hear 0", async ({ page }) => {
  await expect(link(page, "Tasks")).toHaveAccessibleDescription("0 open tasks");
  expect(await visibleCount(page, "Tasks")).toBe("");
});

test("a count that changed on the list screen rolls to its new number after the way back", async ({
  page,
}) => {
  await addTasksTo(page, "Tasks", ["Milk", "Bread"]);
  await expect(link(page, "Tasks")).toHaveAccessibleDescription("2 open tasks");
  await link(page, "Tasks").click();
  // The lists screen leaves. Only the new lists screen after the way back counts.
  await transitionDone(page);
  // Record each number that the new lists screen shows for the list, from its first render.
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seenCounts: seen });
    const record = () => {
      const anchor = [...document.querySelectorAll("a")].find(
        (element) => element.textContent === "Tasks" && element.closest("li") !== null,
      );
      const text = anchor?.nextElementSibling?.textContent;
      if (text !== undefined && text !== seen.at(-1)) seen.push(text);
    };
    new MutationObserver(record).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await page.getByRole("checkbox", { name: "Milk" }).dispatchEvent("click");

  await page.getByRole("link", { name: "Lists" }).click();

  await expect(link(page, "Tasks")).toHaveAccessibleDescription("1 open task, 1 of 2 done");
  await expect.poll(() => visibleCount(page, "Tasks")).toBe("1");
  const seen = await page.evaluate(
    () => (window as unknown as { seenCounts: string[] }).seenCounts,
  );
  // The old number shows first, and then the new one rolls in. During the roll, both show.
  expect(seen[0]).toBe("2");
  expect(seen.at(-1)).toBe("1");
});

/**
 * The share of the row that the progress line fills. The line is only a picture, so it has no
 * role. Screen readers get the progress from the description of the link.
 */
function progressShare(page: Page, title: string): Promise<number> {
  return link(page, title).evaluate((element) => {
    const content = element.parentElement;
    const line = content?.querySelector('[style*="--progress"]');
    if (content === null || line === null || line === undefined) return Number.NaN;
    return line.getBoundingClientRect().width / content.getBoundingClientRect().width;
  });
}

/** Completes tasks in a list, and goes back to the lists screen. */
async function completeIn(page: Page, list: string, titles: readonly string[]): Promise<void> {
  await link(page, list).click();
  // The lists screen leaves. Only the new lists screen after the way back counts.
  await transitionDone(page);
  for (const title of titles) {
    await page.getByRole("checkbox", { name: title }).dispatchEvent("click");
  }
  await page.getByRole("link", { name: "Lists" }).click();
}

test("a list shows the share of its completed tasks in a thin line", async ({ page }) => {
  await addTasksTo(page, "Tasks", ["Milk", "Bread", "Eggs", "Tea"]);
  expect(await progressShare(page, "Tasks")).toBe(0);

  await completeIn(page, "Tasks", ["Milk"]);

  await expect(link(page, "Tasks")).toHaveAccessibleDescription("3 open tasks, 1 of 4 done");
  await expect.poll(() => progressShare(page, "Tasks")).toBeCloseTo(0.25);

  await completeIn(page, "Tasks", ["Bread", "Eggs", "Tea"]);

  await expect(link(page, "Tasks")).toHaveAccessibleDescription("0 open tasks, 4 of 4 done");
  await expect.poll(() => progressShare(page, "Tasks")).toBeCloseTo(1);
});

test("the progress line grows after the way back, so the user sees the change", async ({
  page,
}) => {
  await addTasksTo(page, "Tasks", ["Milk", "Bread"]);
  await link(page, "Tasks").click();
  // The lists screen leaves. Only the new lists screen after the way back counts.
  await transitionDone(page);
  // Record each share that the new lists screen gives the list, from its first render.
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seenShares: seen });
    const record = () => {
      const anchor = [...document.querySelectorAll("a")].find(
        (element) => element.textContent === "Tasks" && element.closest("li") !== null,
      );
      const line = anchor?.parentElement?.querySelector<HTMLElement>('[style*="--progress"]');
      const share = line?.style.getPropertyValue("--progress");
      if (share !== undefined && share !== seen.at(-1)) seen.push(share);
    };
    new MutationObserver(record).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });
  });

  await page.getByRole("checkbox", { name: "Milk" }).dispatchEvent("click");

  await page.getByRole("link", { name: "Lists" }).click();

  await expect.poll(() => progressShare(page, "Tasks")).toBeCloseTo(0.5);
  const seen = await page.evaluate(
    () => (window as unknown as { seenShares: string[] }).seenShares,
  );
  // The old share shows first, and then the line grows to the new one.
  expect(seen).toEqual(["0", "0.5"]);
});

test("with reduced motion, the progress line shows the new share at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await addTasksTo(page, "Tasks", ["Milk", "Bread"]);

  await completeIn(page, "Tasks", ["Milk"]);

  await expect(page.getByRole("heading", listsHeading)).toBeVisible();
  expect(await progressShare(page, "Tasks")).toBeCloseTo(0.5);
});

/** True when the row of the list shows the check mark of a done list in place of its count. */
function showsDoneMark(page: Page, title: string): Promise<boolean> {
  return link(page, title).evaluate(
    (element) => element.nextElementSibling?.querySelector("svg") != null,
  );
}

/** The opacity of the progress line of the list. */
function progressOpacity(page: Page, title: string): Promise<string> {
  return link(page, title).evaluate((element) => {
    const line = element.parentElement?.querySelector('[style*="--progress"]');
    return line == null ? "" : getComputedStyle(line).opacity;
  });
}

test("a done list shows a check mark in place of its count, and its line fades", async ({
  page,
}) => {
  // A list without tasks is not done.
  expect(await showsDoneMark(page, "Tasks")).toBe(false);
  await addTasksTo(page, "Tasks", ["Milk", "Bread"]);

  await completeIn(page, "Tasks", ["Milk", "Bread"]);

  await expect.poll(() => showsDoneMark(page, "Tasks")).toBe(true);
  await expect.poll(() => visibleCount(page, "Tasks")).toBe("");
  await expect.poll(() => progressOpacity(page, "Tasks")).toBe("0");
  await expect(link(page, "Tasks")).toHaveAccessibleDescription("0 open tasks, 2 of 2 done");

  // A task that opens again takes the check mark away.
  await completeIn(page, "Tasks", ["Milk"]);

  await expect.poll(() => visibleCount(page, "Tasks")).toBe("1");
  await expect.poll(() => showsDoneMark(page, "Tasks")).toBe(false);
  await expect.poll(() => progressOpacity(page, "Tasks")).toBe("0.4");
});

test("the check mark comes after the way back, so the user sees the list get done", async ({
  page,
}) => {
  await addTasksTo(page, "Tasks", ["Milk"]);
  await link(page, "Tasks").click();
  // The lists screen leaves. Only the new lists screen after the way back counts.
  await transitionDone(page);
  // Record what the count of the new lists screen shows, from its first render.
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seenMarks: seen });
    const record = () => {
      const anchor = [...document.querySelectorAll("a")].find(
        (element) => element.textContent === "Tasks" && element.closest("li") !== null,
      );
      const count = anchor?.nextElementSibling;
      if (count == null) return;
      const shown = count.querySelector("svg") === null ? count.textContent : "check";
      if (shown !== seen.at(-1)) seen.push(shown);
    };
    new MutationObserver(record).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await page.getByRole("checkbox", { name: "Milk" }).dispatchEvent("click");

  await page.getByRole("link", { name: "Lists" }).click();

  await expect.poll(() => showsDoneMark(page, "Tasks")).toBe(true);
  const seen = await page.evaluate(() => (window as unknown as { seenMarks: string[] }).seenMarks);
  // The old number shows first, and then the check mark draws in its place.
  expect(seen[0]).toBe("1");
  expect(seen.at(-1)).toBe("check");
});

test("a list that an undo brings back lights up", async ({ page }) => {
  await addLists(page, ["Groceries"]);
  if (!(await page.getByRole("button", { name: "Actions for Groceries" }).isVisible())) {
    await link(page, "Groceries").hover();
  }
  await page.getByRole("button", { name: "Actions for Groceries" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(toast(page)).toContainText("Deleted “Groceries”");

  // The pulse is short. The page reads the animations in the frame after the undo.
  const animations = await page.evaluate(() => {
    document.querySelector<HTMLElement>("[data-toast] button")?.click();
    return new Promise<string[]>((resolve) => {
      requestAnimationFrame(() => {
        const row = [...document.querySelectorAll("li")].find((item) =>
          item.textContent.includes("Groceries"),
        );
        resolve(
          (row?.getAnimations({ subtree: true }) ?? []).map((animation) =>
            animation instanceof CSSAnimation ? animation.animationName : "",
          ),
        );
      });
    });
  });

  expect(animations.some((name) => name.includes("pulse"))).toBe(true);
});

test("the title of a new list and of a renamed list starts where the list titles start", async ({
  page,
}) => {
  /** The left edge of the text in a link or a text field. */
  const textLeft = (locator: ReturnType<Page["getByRole"]>) =>
    locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return (
        element.getBoundingClientRect().left +
        parseFloat(style.borderLeftWidth) +
        parseFloat(style.paddingLeft)
      );
    });
  const listTitle = await textLeft(link(page, "Tasks"));

  await page.getByRole("button", { name: "Add list" }).click();
  expect(await textLeft(page.getByRole("textbox", { name: "New list" }))).toBeCloseTo(listTitle, 0);
  await page.keyboard.press("Escape");

  if (!(await page.getByRole("button", { name: "Actions for Tasks" }).isVisible())) {
    await link(page, "Tasks").hover();
  }
  await page.getByRole("button", { name: "Actions for Tasks" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  expect(await textLeft(page.getByRole("textbox", { name: "List title" }))).toBeCloseTo(
    listTitle,
    0,
  );
});

test("the mouse handle moves a list", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens use a long press.");
  await addLists(page, ["Groceries"]);
  const row = await page.getByRole("listitem").first().boundingBox();
  if (row === null) throw new Error("The row has no layout.");
  // The handle is the last control at the end of the row.
  const handleX = row.x + row.width - 22;
  const startY = row.y + row.height / 2;

  await page.mouse.move(handleX, startY);
  await page.mouse.down();
  await page.mouse.move(handleX, startY + row.height * 1.2, { steps: 10 });
  await page.mouse.up();

  await expect
    .poll(() => readLists(page))
    .toEqual(["Tasks: 0 open tasks", "Groceries: 0 open tasks"]);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`has no accessibility violations with lists and an open menu, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await addLists(page, ["Groceries", "Work", "Travel", "Books", "Home", "Garden"]);
    await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);

    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    if (!(await page.getByRole("button", { name: "Actions for Work" }).isVisible())) {
      await link(page, "Work").hover();
    }
    await page.getByRole("button", { name: "Actions for Work" }).click();
    // The menu fades in. Its colors are final only at full opacity.
    await expect(page.getByRole("menu")).toHaveCSS("opacity", "1");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
