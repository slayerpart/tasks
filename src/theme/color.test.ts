import { describe, expect, it } from "vitest";
import { contrast, inSrgb, mixOklch, parseColor, toHex } from "./color.ts";

describe("contrast", () => {
  it("gives the WCAG ratios of known colors", () => {
    expect(contrast(parseColor("#ffffff"), parseColor("#000000"))).toBeCloseTo(21, 1);
    expect(contrast(parseColor("oklch(100% 0 0)"), parseColor("oklch(0% 0 0)"))).toBeCloseTo(21, 1);
    // The lightest gray with 4.5:1 on white.
    expect(contrast(parseColor("#767676"), parseColor("#ffffff"))).toBeCloseTo(4.54, 2);
    expect(contrast(parseColor("#ff0000"), parseColor("#ffffff"))).toBeCloseTo(4, 1);
  });
});

describe("parseColor", () => {
  it("reads hex and oklch() to the same color", () => {
    const fromHex = parseColor("#ff0000");
    expect(fromHex.l).toBeCloseTo(0.628, 3);
    expect(fromHex.c).toBeCloseTo(0.2577, 3);
    expect(fromHex.h).toBeCloseTo(29.23, 1);
  });

  it("rejects other color formats", () => {
    expect(() => parseColor("red")).toThrow();
  });
});

describe("mixOklch", () => {
  it("mixes along the shorter hue arc, as color-mix() in oklch does", () => {
    const mix = mixOklch({ l: 0.5, c: 0.1, h: 350 }, { l: 0.7, c: 0.2, h: 30 }, 0.5);

    expect(mix.l).toBeCloseTo(0.6);
    expect(mix.c).toBeCloseTo(0.15);
    expect(mix.h).toBeCloseTo(10);
  });

  it("keeps the hue of the colored end when the other end is gray", () => {
    expect(mixOklch({ l: 0.5, c: 0, h: 0 }, { l: 0.7, c: 0.2, h: 250 }, 0.25).h).toBeCloseTo(250);
  });
});

describe("toHex", () => {
  it("gives back the hex color that it read", () => {
    for (const hex of ["#1e1e2e", "#eff1f5", "#ff0000", "#000000", "#ffffff"]) {
      expect(toHex(parseColor(hex))).toBe(hex);
    }
  });
});

describe("inSrgb", () => {
  it("tells colors that sRGB can show from those it cannot", () => {
    expect(inSrgb(parseColor("#00ff00"))).toBe(true);
    expect(inSrgb({ l: 0.9, c: 0.4, h: 140 })).toBe(false);
  });
});
