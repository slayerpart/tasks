/**
 * Color math for the contrast checks of the themes. It follows CSS: `color-mix(in oklch)` mixes
 * along the shorter hue arc, and a color outside sRGB loses chroma until it fits.
 */

/** A color in OKLCH. `l` is 0 to 1, `h` is in degrees. */
export interface Oklch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

type Rgb = readonly [number, number, number];

const oklchPattern = /^oklch\((?<l>[\d.]+)%\s+(?<c>[\d.]+)\s+(?<h>[\d.]+)\)$/;
const hexPattern = /^#(?<hex>[\da-f]{6})$/i;

/** Reads `oklch(L% C H)` or `#rrggbb`. */
export function parseColor(text: string): Oklch {
  const oklch = oklchPattern.exec(text)?.groups;
  if (oklch !== undefined) {
    return { l: Number(oklch["l"]) / 100, c: Number(oklch["c"]), h: Number(oklch["h"]) };
  }
  const hex = hexPattern.exec(text)?.groups?.["hex"];
  if (hex === undefined) throw new Error(`"${text}" is not an oklch() or #rrggbb color.`);
  const channel = (index: number) => decode(parseInt(hex.slice(index, index + 2), 16) / 255);
  return linearToOklch([channel(0), channel(2), channel(4)]);
}

/** The color at `amount` (0 to 1) from `from` to `to`, as `color-mix(in oklch)` gives it. */
export function mixOklch(from: Oklch, to: Oklch, amount: number): Oklch {
  // A gray has no hue. The mix then takes the hue of the other color.
  const fromHue = from.c < 1e-4 ? to.h : from.h;
  const toHue = to.c < 1e-4 ? from.h : to.h;
  let delta = toHue - fromHue;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return {
    l: from.l + (to.l - from.l) * amount,
    c: from.c + (to.c - from.c) * amount,
    h: (fromHue + delta * amount + 360) % 360,
  };
}

/** True when the color is in sRGB, with a small margin for rounding. */
export function inSrgb(color: Oklch): boolean {
  return oklchToLinear(color).every((value) => value >= -1e-3 && value <= 1 + 1e-3);
}

/** WCAG relative luminance, after the browser has fitted the color into sRGB. */
export function luminance(color: Oklch): number {
  const [r, g, b] = oklchToLinear(toGamut(color)).map((value) => Math.min(1, Math.max(0, value)));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: Oklch, b: Oklch): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

/** The color as `#rrggbb`, after the browser has fitted it into sRGB. */
export function toHex(color: Oklch): string {
  return `#${oklchToLinear(toGamut(color))
    .map((value) => {
      const linear = Math.min(1, Math.max(0, value));
      const encoded = linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055;
      return Math.round(encoded * 255)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
}

/** Lowers the chroma until the color fits into sRGB, as CSS gamut mapping does. */
function toGamut(color: Oklch): Oklch {
  if (inSrgb(color)) return color;
  let low = 0;
  let high = color.c;
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2;
    if (inSrgb({ ...color, c: middle })) low = middle;
    else high = middle;
  }
  return { ...color, c: low };
}

function decode(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function oklchToLinear({ l, c, h }: Oklch): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ] as const;
  return [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ];
}

function linearToOklch([r, g, b]: Rgb): Oklch {
  const l = Math.cbrt(0.4122214708 * r + 0.5363015253 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bValue = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = (Math.atan2(bValue, a) * 180) / Math.PI;
  return { l: lightness, c: Math.hypot(a, bValue), h: (hue + 360) % 360 };
}
