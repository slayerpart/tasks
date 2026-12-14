type OklchColor = `oklch(${string})`;
/** Catppuccin and Tokyo Night give their palettes in hex. They keep them as they are. */
type HexColor = `#${string}`;
type Color = OklchColor | HexColor;

/** A color for the light and the dark color scheme. */
interface SchemeColor {
  readonly light: Color;
  readonly dark: Color;
}

export interface Theme {
  readonly surface: SchemeColor;
  readonly text: SchemeColor;
  readonly focus: SchemeColor;
  /** The screen title and the controls of the header, in the hue of the theme. */
  readonly heading: SchemeColor;
  /** The tips, a quiet text in the hue of the theme. It has 4.5:1 contrast with the surface. */
  readonly hintText: SchemeColor;
  /**
   * The heat colors of open tasks. Task titles are 20 px and bold, which is large text in WCAG
   * terms. Every mix of the two colors must have 3:1 contrast with the row text.
   */
  readonly heatStart: SchemeColor;
  readonly heatEnd: SchemeColor;
  /** The text and the icons on heat colors and on the swipe colors. */
  readonly rowText: SchemeColor;
  /**
   * A soft shadow under the row text: blackish under white letters, whitish under dark ones.
   * The contrast checks do not count it: the row text has its contrast without it.
   */
  readonly rowTextShadow: SchemeColor;
  /**
   * The share of the row color in the row text, 0 to 1: the text takes a trace of its row. A
   * theme whose rows are close to 3:1 takes less.
   */
  readonly rowTextTint: number;
  readonly completedSurface: SchemeColor;
  /** Also small text on the surface, for example tips. It has 4.5:1 contrast. */
  readonly completedText: SchemeColor;
  /** The track behind a row that the user swipes, and its colors when an action is armed. */
  readonly swipeTrack: SchemeColor;
  readonly swipeComplete: SchemeColor;
  /** Also the surface of buttons that delete. Their text has 4.5:1 contrast. */
  readonly swipeDelete: SchemeColor;
  /** Text that tells about a failure. It has 4.5:1 contrast with the surface. */
  readonly errorText: SchemeColor;
}

function same(color: Color): SchemeColor {
  return { light: color, dark: color };
}

/** The soft shadow under white row letters. */
const darkShadow = "oklch(19% 0.017 285 / 0.35)";
/** The soft shadow under dark row letters. */
const lightShadow = "oklch(100% 0 0 / 0.35)";

/** The neutral colors of the screens. Most themes change only the rows and the accent. */
const neutral = {
  rowTextTint: 0.12,
  rowTextShadow: same(darkShadow),
  surface: { light: "oklch(98% 0.004 60)", dark: "oklch(17% 0.006 60)" },
  text: { light: "oklch(22% 0.01 60)", dark: "oklch(95% 0.005 60)" },
  rowText: same("oklch(100% 0 0)"),
  completedSurface: { light: "oklch(94% 0.004 60)", dark: "oklch(24% 0.006 60)" },
  completedText: { light: "oklch(52% 0.01 60)", dark: "oklch(68% 0.01 60)" },
  swipeTrack: { light: "oklch(32% 0.01 60)", dark: "oklch(11% 0.005 60)" },
  swipeComplete: { light: "oklch(60% 0.15 150)", dark: "oklch(56% 0.14 150)" },
  swipeDelete: { light: "oklch(42% 0.17 25)", dark: "oklch(40% 0.16 25)" },
  errorText: { light: "oklch(48% 0.19 25)", dark: "oklch(74% 0.14 25)" },
} as const satisfies Partial<Theme>;

/** The accent of a theme: the focus ring, in the hue of its rows. */
function accent(hue: number, chroma = 0.15): SchemeColor {
  return {
    light: `oklch(52% ${String(chroma)} ${String(hue)})`,
    dark: `oklch(78% ${String(chroma * 0.75)} ${String(hue)})`,
  };
}

/** The text of the screens in the hue of the theme: the titles strong, the tips quiet. */
function tinted(hue: number): Pick<Theme, "heading" | "hintText"> {
  return {
    heading: {
      light: `oklch(46% 0.14 ${String(hue)})`,
      dark: `oklch(84% 0.08 ${String(hue)})`,
    },
    hintText: {
      light: `oklch(50% 0.035 ${String(hue)})`,
      dark: `oklch(72% 0.03 ${String(hue)})`,
    },
  };
}

/** Light rows with dark text need light action colors and a light track. */
function lightActions(
  track: OklchColor,
): Pick<Theme, "swipeTrack" | "swipeComplete" | "swipeDelete"> {
  return {
    swipeTrack: same(track),
    swipeComplete: same("oklch(78% 0.17 150)"),
    swipeDelete: same("oklch(74% 0.13 22)"),
  };
}

export const themes = {
  heat: {
    ...neutral,
    ...tinted(27),
    // The orange end is close to 3:1 with white text.
    rowTextTint: 0.06,
    focus: { light: "oklch(55% 0.2 260)", dark: "oklch(75% 0.15 260)" },
    heatStart: same("oklch(54.5% 0.205 27)"),
    heatEnd: same("oklch(66.5% 0.152 57)"),
  },
  ocean: {
    ...neutral,
    ...tinted(250),
    focus: accent(250, 0.14),
    heatStart: same("oklch(46% 0.15 262)"),
    heatEnd: same("oklch(60% 0.095 215)"),
  },
  forest: {
    ...neutral,
    ...tinted(150),
    focus: accent(150, 0.12),
    heatStart: same("oklch(45% 0.11 155)"),
    heatEnd: same("oklch(60% 0.13 128)"),
  },
  dusk: {
    ...neutral,
    ...tinted(300),
    focus: accent(300),
    heatStart: same("oklch(46% 0.19 295)"),
    heatEnd: same("oklch(60% 0.2 350)"),
  },
  sakura: {
    ...neutral,
    ...tinted(355),
    focus: accent(355),
    heatStart: same("oklch(52% 0.19 0)"),
    heatEnd: same("oklch(64% 0.14 345)"),
  },
  frost: {
    ...neutral,
    ...tinted(235),
    focus: accent(235, 0.1),
    heatStart: same("oklch(44% 0.07 245)"),
    heatEnd: same("oklch(62% 0.045 220)"),
  },
  neon: {
    ...neutral,
    ...tinted(328),
    ...lightActions("oklch(88% 0.02 300)"),
    focus: accent(328),
    heatStart: same("oklch(70% 0.27 328)"),
    heatEnd: same("oklch(85% 0.14 200)"),
    rowText: same("oklch(20% 0.06 300)"),
    rowTextShadow: same(lightShadow),
  },
  citrus: {
    ...neutral,
    ...tinted(130),
    ...lightActions("oklch(90% 0.02 120)"),
    focus: accent(130, 0.13),
    heatStart: same("oklch(82% 0.2 135)"),
    heatEnd: same("oklch(90% 0.17 100)"),
    rowText: same("oklch(26% 0.06 125)"),
    rowTextShadow: same(lightShadow),
  },
  // Latte in the light color scheme and Mocha in the dark one. Where a palette color misses the
  // contrast for our use, a darker color of the same palette or hue takes its place.
  catppuccin: {
    surface: { light: "#eff1f5", dark: "#1e1e2e" },
    text: { light: "#4c4f69", dark: "#cdd6f4" },
    focus: { light: "#8839ef", dark: "#cba6f7" },
    // Mauve, the accent of the palette.
    heading: { light: "#8839ef", dark: "#cba6f7" },
    hintText: { light: "#5c5f77", dark: "#a6adc8" },
    heatStart: { light: "#d20f39", dark: "#f38ba8" },
    // Peach misses the contrast with the light row text, so Latte goes from red to mauve.
    heatEnd: { light: "#8839ef", dark: "#fab387" },
    rowText: { light: "#eff1f5", dark: "#11111b" },
    // Latte has white letters, Mocha dark ones.
    rowTextShadow: { light: darkShadow, dark: lightShadow },
    rowTextTint: 0.12,
    completedSurface: { light: "#e6e9ef", dark: "#313244" },
    completedText: { light: "#5c5f77", dark: "#a6adc8" },
    swipeTrack: { light: "#4c4f69", dark: "#9399b2" },
    swipeComplete: { light: "#179299", dark: "#a6e3a1" },
    swipeDelete: { light: "#d20f39", dark: "#f38ba8" },
    errorText: { light: "#d20f39", dark: "#f38ba8" },
  },
  // Day in the light color scheme and Night in the dark one.
  tokyoNight: {
    surface: { light: "#e1e2e7", dark: "#1a1b26" },
    text: { light: "#3760bf", dark: "#c0caf5" },
    focus: { light: "#2e7de9", dark: "#7aa2f7" },
    // The text blue of Day. The bright blue of the palette misses 4.5:1 on its surface.
    heading: { light: "#3760bf", dark: "#7aa2f7" },
    hintText: { light: "#4c5a8f", dark: "#a9b1d6" },
    // Night has white row text. Its bright palette colors are too light for it, so the rows
    // use the palette purple (#9d7cd8) and blue (#7aa2f7), each mixed 20% with the background
    // of Night.
    heatStart: { light: "#9854f1", dark: "#7d68b3" },
    heatEnd: { light: "#2e7de9", dark: "#6983c9" },
    rowText: { light: "#e1e2e7", dark: "#ffffff" },
    rowTextShadow: same(darkShadow),
    // The rows of Day are close to 3:1 with their text.
    rowTextTint: 0.03,
    completedSurface: { light: "#d0d5e3", dark: "#292e42" },
    completedText: { light: "#4c5a8f", dark: "#a9b1d6" },
    // The swipe colors of Night are the palette green and red, darker, for the whitish icons.
    swipeTrack: { light: "#3760bf", dark: "#16161e" },
    swipeComplete: { light: "#587539", dark: "#446b00" },
    swipeDelete: { light: "#a8323e", dark: "#8e2e44" },
    errorText: { light: "#a8323e", dark: "#f7768e" },
  },
} as const satisfies Record<string, Theme>;

export type ThemeId = keyof typeof themes;

/** The tokens of a theme that are colors. */
export type ThemeColor = {
  [Token in keyof Theme]: Theme[Token] extends SchemeColor ? Token : never;
}[keyof Theme];

/** "system" follows the setting of the device. */
export type ColorScheme = "system" | "light" | "dark";

/** The names that the settings show. */
export const themeNames = {
  heat: "Heat",
  ocean: "Ocean",
  forest: "Forest",
  dusk: "Dusk",
  sakura: "Sakura",
  frost: "Frost",
  neon: "Neon",
  citrus: "Citrus",
  catppuccin: "Catppuccin",
  tokyoNight: "Tokyo Night",
} as const satisfies Record<ThemeId, string>;

export const defaultThemeId: ThemeId = "heat";
export const defaultTheme: Theme = themes[defaultThemeId];

function kebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** Maps a theme to CSS custom properties. Each value follows the system color scheme. */
export function themeToCssVariables(theme: Theme): Record<`--${string}`, string> {
  return Object.fromEntries(
    Object.entries(theme).map(([token, value]: [string, SchemeColor | number]) =>
      typeof value === "number"
        ? [`--${kebabCase(token)}`, `${String(Math.round(value * 100))}%`]
        : [`--color-${kebabCase(token)}`, `light-dark(${value.light}, ${value.dark})`],
    ),
  );
}

/** The part of an element that a theme writes to. The server build has no DOM types. */
interface StyledElement {
  readonly style: { setProperty(name: string, value: string): void };
}

export function applyTheme(theme: Theme, root: StyledElement): void {
  for (const [name, value] of Object.entries(themeToCssVariables(theme))) {
    root.style.setProperty(name, value);
  }
}
