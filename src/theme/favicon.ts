import { mixOklch, parseColor, toHex } from "./color.ts";
import { themes, type ColorScheme, type Theme, type ThemeId } from "./theme.ts";

/** The three rows of the icon: heat, top of the row, and length of its title line. */
const rows = [
  { heat: 0, y: 0, height: 11, line: 13 },
  { heat: 0.5, y: 11, height: 10.5, line: 17 },
  { heat: 1, y: 21.5, height: 10.5, line: 10 },
] as const;

/** The rows of the icon in one color scheme, as SVG. */
function rowsOf(theme: Theme, scheme: "light" | "dark", className: string): string {
  const start = parseColor(theme.heatStart[scheme]);
  const end = parseColor(theme.heatEnd[scheme]);
  const text = toHex(parseColor(theme.rowText[scheme]));
  const shapes = rows.map(({ heat, y, height, line }) => {
    const fill = toHex(mixOklch(start, end, heat));
    return (
      `<rect y="${String(y)}" width="32" height="${String(height)}" fill="${fill}"/>` +
      `<rect x="7" y="${String(y + height / 2 - 1.2)}" width="${String(line)}" height="2.4" rx="1.2" fill="${text}"/>`
    );
  });
  return `<g class="${className}">${shapes.join("")}</g>`;
}

/**
 * The icon of the app in the colors of a theme: a tile of three heat rows with their titles.
 * With the system color scheme, it holds both variants, and the browser shows the right one.
 */
export function faviconSvg(theme: Theme, scheme: ColorScheme): string {
  const light = rowsOf(theme, "light", "light");
  const dark = rowsOf(theme, "dark", "dark");
  const content =
    scheme === "light"
      ? light
      : scheme === "dark"
        ? dark
        : light === dark.replace('class="dark"', 'class="light"')
          ? light
          : `<style>.dark{display:none}@media (prefers-color-scheme:dark){.light{display:none}.dark{display:inline}}</style>${light}${dark}`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
    `<clipPath id="tile"><rect width="32" height="32" rx="8"/></clipPath>` +
    `<g clip-path="url(#tile)">${content}</g></svg>`
  );
}

/**
 * The path of the icon of a theme. The icons are files of the site, so the content security
 * policy allows them, unlike data URLs.
 */
export function faviconPath(theme: ThemeId, scheme: ColorScheme): string {
  return `/favicons/${theme}${scheme === "system" ? "" : `-${scheme}`}.svg`;
}

/** Each icon file that the build writes: one for each theme and each choice of color scheme. */
export function faviconFiles(): readonly { readonly path: string; readonly svg: string }[] {
  const schemes = ["system", "light", "dark"] as const;
  return (Object.keys(themes) as ThemeId[]).flatMap((theme) =>
    schemes.map((scheme) => ({
      path: faviconPath(theme, scheme),
      svg: faviconSvg(themes[theme], scheme),
    })),
  );
}

/**
 * The title lines of the home screen icon, in a 100 × 100 box. Android crops an icon to a shape
 * that always holds the circle of radius 40 in the middle, so every line stays in it.
 */
export const appIconLines = [
  { heat: 0, x: 30, y: 16.5, width: 36 },
  { heat: 0.5, x: 30, y: 46.5, width: 48 },
  { heat: 1, x: 30, y: 76.5, width: 28 },
] as const;

export const appIconLineHeight = 7;

/**
 * The icon for the home screen, in Heat: three full rows with no corners and no clear parts,
 * because Android and iOS cut the shape of an app icon themselves.
 */
export function appIconSvg(theme: Theme): string {
  const start = parseColor(theme.heatStart.light);
  const end = parseColor(theme.heatEnd.light);
  const text = toHex(parseColor(theme.rowText.light));
  const bands = appIconLines.map(({ heat }, index) => {
    const fill = toHex(mixOklch(start, end, heat));
    // Each band reaches into the next one, so no seam shows between them.
    return `<rect y="${String(index * 33.3)}" width="100" height="${String(index === 2 ? 33.4 : 34)}" fill="${fill}"/>`;
  });
  const lines = appIconLines.map(
    ({ x, y, width }) =>
      `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(appIconLineHeight)}" rx="3.5" fill="${text}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${bands.join("")}${lines.join("")}</svg>`;
}
