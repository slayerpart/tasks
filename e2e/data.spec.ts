import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("the settings save a copy of the lists and the theme as a JSON file", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Dusk" }).check();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download a copy" }).click();
  const file = await download;

  expect(file.suggestedFilename()).toMatch(/^tasks-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(await readFile(await file.path(), "utf8")) as unknown;
  expect(data).toMatchObject({
    format: "tasks-export",
    version: 1,
    settings: { theme: "dusk" },
  });
});
