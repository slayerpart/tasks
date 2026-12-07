import { describe, expect, it } from "vitest";
import {
  appIconLineHeight,
  appIconLines,
  appIconSvg,
  faviconFiles,
  faviconPath,
  faviconSvg,
} from "./favicon.ts";
import { themes } from "./theme.ts";

describe("faviconSvg", () => {
  it("gives a file for each theme and each choice of color scheme", () => {
    const paths = faviconFiles().map((file) => file.path);

    expect(paths).toHaveLength(30);
    expect(new Set(paths).size).toBe(30);
    expect(paths).toContain(faviconPath("heat", "system"));
    expect(faviconPath("tokyoNight", "dark")).toBe("/favicons/tokyoNight-dark.svg");
  });

  it("holds one variant when the theme looks the same in light and dark", () => {
    expect(faviconSvg(themes.ocean, "system")).not.toContain("@media");
  });

  it("holds both variants of a theme that differs, and only one for a fixed choice", () => {
    const system = faviconSvg(themes.catppuccin, "system");
    expect(system).toContain("@media (prefers-color-scheme:dark)");
    // Latte red in light, Mocha red in dark.
    expect(system).toContain("#d20f39");
    expect(system).toContain("#f38ba8");

    const dark = faviconSvg(themes.catppuccin, "dark");
    expect(dark).not.toContain("#d20f39");
    expect(dark).toContain("#f38ba8");
  });
});

describe("appIconSvg", () => {
  it("keeps every title line in the circle that Android never crops", () => {
    for (const { x, y, width } of appIconLines) {
      for (const [cornerX, cornerY] of [
        [x, y],
        [x + width, y],
        [x, y + appIconLineHeight],
        [x + width, y + appIconLineHeight],
      ] as const) {
        expect(Math.hypot(cornerX - 50, cornerY - 50)).toBeLessThanOrEqual(40);
      }
    }
  });

  it("fills the whole square, with no rounded corners", () => {
    expect(appIconSvg(themes.heat)).not.toContain("clipPath");
    expect(appIconSvg(themes.heat)).toContain('width="100"');
  });
});
