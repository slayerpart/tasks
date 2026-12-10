import { describe, expect, it } from "vitest";
import { contrast, luminance, mixOklch, parseColor } from "./color.ts";
import { applyTheme, defaultTheme, themes, type Theme, type ThemeColor } from "./theme.ts";

describe("applyTheme", () => {
  it("writes each token as a kebab-case CSS variable that follows the color scheme", () => {
    const root = document.createElement("div");

    applyTheme(defaultTheme, root);

    expect(root.style.getPropertyValue("--color-surface")).toBe(
      `light-dark(${defaultTheme.surface.light}, ${defaultTheme.surface.dark})`,
    );
    expect(root.style.getPropertyValue("--color-heat-start")).toBe(
      `light-dark(${defaultTheme.heatStart.light}, ${defaultTheme.heatStart.dark})`,
    );
    expect(root.style.getPropertyValue("--color-completed-text")).toBe(
      `light-dark(${defaultTheme.completedText.light}, ${defaultTheme.completedText.dark})`,
    );
  });

  it("writes the tint of the row text as a percentage", () => {
    const root = document.createElement("div");

    applyTheme(themes.ocean, root);

    expect(root.style.getPropertyValue("--row-text-tint")).toBe("12%");
  });
});

/** The contrast of two tokens of a theme in one color scheme. */
function ratio(theme: Theme, scheme: "light" | "dark", a: ThemeColor, b: ThemeColor): number {
  return contrast(parseColor(theme[a][scheme]), parseColor(theme[b][scheme]));
}

describe.each(Object.entries(themes))("the %s theme", (_, theme: Theme) => {
  describe.each(["light", "dark"] as const)("in the %s color scheme", (scheme) => {
    it("has 3:1 between the row text and every heat color", () => {
      const start = parseColor(theme.heatStart[scheme]);
      const end = parseColor(theme.heatEnd[scheme]);
      const text = parseColor(theme.rowText[scheme]);
      // Rows mix the two colors by their place, in steps of at least a fifth.
      for (let step = 0; step <= 20; step++) {
        expect(contrast(mixOklch(start, end, step / 20), text)).toBeGreaterThanOrEqual(3);
      }
    });

    it("has 3:1 between the tinted row text and every heat color", () => {
      const start = parseColor(theme.heatStart[scheme]);
      const end = parseColor(theme.heatEnd[scheme]);
      const text = parseColor(theme.rowText[scheme]);
      for (let step = 0; step <= 20; step++) {
        const surface = mixOklch(start, end, step / 20);
        // As the CSS of the rows: the row text with a trace of the row color.
        const tinted = mixOklch(text, surface, theme.rowTextTint);
        expect(contrast(surface, tinted)).toBeGreaterThanOrEqual(3);
      }
    });

    it("has a dark shadow under light row letters, and a light one under dark letters", () => {
      const lettersAreLight = luminance(parseColor(theme.rowText[scheme])) > 0.18;
      const shadowLightness = Number(
        /^oklch\((?<l>[\d.]+)%/.exec(theme.rowTextShadow[scheme])?.groups?.["l"],
      );

      expect(shadowLightness < 50).toBe(lettersAreLight);
    });

    it("has 3:1 between the row text and the swipe colors", () => {
      expect(ratio(theme, scheme, "rowText", "swipeComplete")).toBeGreaterThanOrEqual(3);
      expect(ratio(theme, scheme, "rowText", "swipeTrack")).toBeGreaterThanOrEqual(3);
    });

    it("has 4.5:1 between the row text and the delete color, which buttons use", () => {
      expect(ratio(theme, scheme, "rowText", "swipeDelete")).toBeGreaterThanOrEqual(4.5);
    });

    it("has 4.5:1 for small text on the surfaces", () => {
      expect(ratio(theme, scheme, "text", "surface")).toBeGreaterThanOrEqual(4.5);
      expect(ratio(theme, scheme, "errorText", "surface")).toBeGreaterThanOrEqual(4.5);
      expect(ratio(theme, scheme, "completedText", "surface")).toBeGreaterThanOrEqual(4.5);
      expect(ratio(theme, scheme, "completedText", "completedSurface")).toBeGreaterThanOrEqual(4.5);
      expect(ratio(theme, scheme, "hintText", "surface")).toBeGreaterThanOrEqual(4.5);
    });

    it("has 4.5:1 between the screen title and the surface, more than its large text needs", () => {
      expect(ratio(theme, scheme, "heading", "surface")).toBeGreaterThanOrEqual(4.5);
    });

    it("has 3:1 between the focus ring and the surface", () => {
      expect(ratio(theme, scheme, "focus", "surface")).toBeGreaterThanOrEqual(3);
    });
  });
});
