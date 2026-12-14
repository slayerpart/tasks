import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const install = { level: 2, name: "Install" } as const;

/** The settings of a new device. */
async function openSettings(page: Page): Promise<void> {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
}

/**
 * Sends the install offer of Chrome and Edge. The test browsers send none. The user then makes
 * `outcome` in the install dialog of the browser.
 */
async function offerInstall(page: Page, outcome: "accepted" | "dismissed"): Promise<void> {
  await page.evaluate((outcome) => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: () => {
        const counted = window as unknown as { installDialogs?: number };
        counted.installDialogs = (counted.installDialogs ?? 0) + 1;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

function installDialogs(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { installDialogs?: number }).installDialogs ?? 0,
  );
}

test.describe("with the install offer of the browser", () => {
  test.beforeEach(({ browserName, hasTouch }) => {
    test.skip(browserName === "webkit" && hasTouch, "iOS has no install offer.");
  });

  test("a browser without an install offer has no install section", async ({ page }) => {
    await openSettings(page);

    await expect(page.getByRole("heading", install)).toHaveCount(0);
  });

  test("the settings show the install dialog of the browser", async ({ page }) => {
    await openSettings(page);
    await offerInstall(page, "accepted");
    const section = page.getByRole("region", { name: "Install" });

    // With the keyboard, so the focus is on the button in every browser.
    await section.getByRole("button", { name: "Install Tasks" }).focus();
    await page.keyboard.press("Enter");

    await expect(section.getByRole("status")).toHaveText("Tasks is installed on this device.");
    expect(await installDialogs(page)).toBe(1);
    await expect(section.getByRole("button")).toHaveCount(0);
    // The button has gone, so the section has the focus.
    await expect(section).toBeFocused();
  });

  test("after the user closes the install dialog, the settings tell how to install later", async ({
    page,
  }) => {
    await openSettings(page);
    await offerInstall(page, "dismissed");
    const section = page.getByRole("region", { name: "Install" });

    await section.getByRole("button", { name: "Install Tasks" }).focus();
    await page.keyboard.press("Enter");

    await expect(section.getByRole("status")).toHaveText(
      "To install Tasks later, use the menu of the browser.",
    );
    await expect(section).toBeFocused();
  });
});

test.describe("on an iPhone", () => {
  test.beforeEach(({ browserName, hasTouch }) => {
    test.skip(browserName !== "webkit" || !hasTouch, "Only iOS adds apps from the Share menu.");
  });

  test("the settings show the steps to the Home Screen", async ({ page }) => {
    await openSettings(page);

    const steps = page.getByRole("region", { name: "Install" }).getByRole("listitem");
    await expect(steps).toHaveText([
      "Tap Share. In Safari, it can be in the More menu (⋯).",
      "Tap Add to Home Screen.",
      "Tap Add.",
    ]);
  });

  test("the app from the Home Screen has no install section", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "standalone", { value: true });
    });
    await openSettings(page);

    await expect(page.getByRole("heading", install)).toHaveCount(0);
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the install section has no accessibility violations in the ${colorScheme} color scheme`, async ({
    page,
    browserName,
    hasTouch,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openSettings(page);
    if (browserName !== "webkit" || !hasTouch) await offerInstall(page, "accepted");
    await expect(page.getByRole("heading", install)).toBeVisible();
    await page.waitForFunction(() => document.getAnimations().length === 0);

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
