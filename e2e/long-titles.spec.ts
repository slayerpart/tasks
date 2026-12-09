import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { openFirstList, transitionDone } from "./app.ts";

const long =
  "Call the insurance company about the broken window in the kitchen and ask for the form";
const veryLong =
  "Renew the passport: bring two photos, the old passport, the birth certificate, the " +
  "registration of the residence, and the fee of eighty euros in cash to the town hall";

/** The number of lines of text that an element shows. */
function lines(element: Locator): Promise<number> {
  return element.evaluate((node) => {
    const lineHeight = parseFloat(getComputedStyle(node).lineHeight);
    return Math.round(node.clientHeight / lineHeight);
  });
}

async function addTask(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type(title);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox")).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await openFirstList(page);
});

test("a long title wraps onto more lines, and its row grows", async ({ page }) => {
  await addTask(page, "Milk");
  await addTask(page, long);

  const title = page.getByRole("button", { name: `Edit ${long}` });
  await expect(title).toHaveText(long);
  expect(await lines(title)).toBeGreaterThan(1);
  const milk = await page.getByRole("button", { name: "Edit Milk" }).boundingBox();
  const row = await title.boundingBox();
  expect(row?.height ?? 0).toBeGreaterThan(milk?.height ?? 0);
});

test("a very long title shows three lines in its row, and all of it in the editor", async ({
  page,
}) => {
  await addTask(page, veryLong);
  const title = page.getByRole("button", { name: `Edit ${veryLong}` });
  await expect(title).toBeVisible();
  const text = title.locator("span").first();
  expect(await text.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  expect(await lines(text)).toBe(3);
  const rowTitleHeight = (await title.boundingBox())?.height ?? 0;

  await title.click();

  const field = page.getByRole("textbox", { name: "Task title" });
  await expect(field).toHaveValue(veryLong);
  // The field is as tall as its text: nothing is hidden.
  expect(await field.evaluate((node) => node.scrollHeight <= node.clientHeight)).toBe(true);
  expect(await field.evaluate((node) => node.clientHeight)).toBeGreaterThan(rowTitleHeight);
});

test("the field grows while the user types a long title", async ({ page }) => {
  await page.getByRole("button", { name: "Add task" }).click();
  const field = page.getByRole("textbox", { name: "New task" });
  const oneLine = await field.evaluate((node) => node.clientHeight);

  await page.keyboard.type(long);

  expect(await field.evaluate((node) => node.clientHeight)).toBeGreaterThan(oneLine);
  expect(await field.evaluate((node) => node.scrollHeight <= node.clientHeight)).toBe(true);
});

test("Enter saves the title and adds no line break", async ({ page }) => {
  await page.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type("Milk");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("button", { name: "Edit Milk" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "New task" })).toHaveValue("");
});

test("line breaks in pasted text become spaces", async ({ page, context, browserName }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await page.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type("Buy ");
  await page.evaluate(() => navigator.clipboard.writeText("milk\nand\r\n  bread"));

  await page.keyboard.press("ControlOrMeta+v");

  const field = page.getByRole("textbox", { name: "New task" });
  await expect(field).toHaveValue("Buy milk and bread");
  // The caret stays after the pasted text.
  await page.keyboard.type("!");
  await expect(field).toHaveValue("Buy milk and bread!");
});

test("a list with a long title wraps, and opens with its title faded in", async ({ page }) => {
  const title = "Things to sort out before the move to the new flat in March";
  await page.getByRole("link", { name: "Lists" }).click();
  await page.getByRole("button", { name: "Add list" }).click();
  await page.keyboard.type(title);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  const link = page.getByRole("link", { name: title, exact: true });
  await expect(link).toBeVisible();
  expect(await lines(link.locator("span"))).toBe(2);
  await transitionDone(page);

  await link.click({ noWaitAfter: true });

  // A title on more lines does not fly. No copy of it moves over the screen.
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.locator("body > span[aria-hidden='true']")).toHaveCount(0);
  await transitionDone(page);
  await expect(page.getByRole("heading", { level: 1, name: title })).toHaveCSS("opacity", "1");
});

test("a list with long titles has no accessibility violations", async ({ page }) => {
  await addTask(page, long);
  await addTask(page, veryLong);
  await transitionDone(page);

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});
