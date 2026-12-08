import { expect, test } from "@playwright/test";
import { openFirstList } from "./app.ts";
import { recordVibrations, swipe } from "./gestures.ts";

test("haptics can be turned off on a touch screen, and stay off after a reload", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, "Only touch screens have haptics.");
  const vibrations = await recordVibrations(page);
  await page.goto("/settings");
  await page.getByRole("switch", { name: "Haptics" }).uncheck();
  await page.reload();
  await expect(page.getByRole("switch", { name: "Haptics" })).not.toBeChecked();

  await openFirstList(page);
  await page.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type("Milk");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  const before = await vibrations();
  await swipe(page.getByRole("button", { name: "Edit Milk" }), 160);

  await expect(page.getByRole("checkbox", { name: "Milk" })).toBeChecked();
  expect((await vibrations()) - before).toBe(0);
});

test("devices without touch show no haptics switch", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "Touch screens have haptics.");
  await page.goto("/settings");

  await expect(page.getByRole("switch", { name: "Sounds" })).toBeChecked();
  await expect(page.getByRole("switch", { name: "Haptics" })).toHaveCount(0);
});
