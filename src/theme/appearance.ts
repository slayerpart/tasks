import { applyTheme, defaultThemeId, themes, type ThemeId } from "./theme.ts";

/** "system" follows the setting of the device. */
export type ColorScheme = "system" | "light" | "dark";

export interface Appearance {
  readonly theme: ThemeId;
  readonly scheme: ColorScheme;
}

export const defaultAppearance: Appearance = { theme: defaultThemeId, scheme: "system" };

const storageKey = "tasks-appearance";

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && Object.hasOwn(themes, value);
}

/** The theme to show for a synced setting. A theme of a newer app shows the default here. */
export function themeOrDefault(theme: string | null): ThemeId {
  return isThemeId(theme) ? theme : defaultThemeId;
}

function isColorScheme(value: unknown): value is ColorScheme {
  return value === "system" || value === "light" || value === "dark";
}

/** Reads the appearance of the last start. Each part that is missing or not valid is the default. */
export function readAppearance(storage: Pick<Storage, "getItem">): Appearance {
  let stored: unknown = null;
  try {
    stored = JSON.parse(storage.getItem(storageKey) ?? "null");
  } catch {
    // Storage that is blocked or holds no JSON gives the default.
  }
  if (typeof stored !== "object" || stored === null) return defaultAppearance;
  const { theme, scheme } = stored as Record<string, unknown>;
  return {
    theme: isThemeId(theme) ? theme : defaultAppearance.theme,
    scheme: isColorScheme(scheme) ? scheme : defaultAppearance.scheme,
  };
}

/** Shows the appearance on the page. The colors of the theme follow the color scheme. */
export function applyAppearance(appearance: Appearance, root: HTMLElement): void {
  applyTheme(themes[appearance.theme], root);
  root.style.colorScheme = appearance.scheme === "system" ? "light dark" : appearance.scheme;
}

export interface AppearanceStore {
  readonly get: () => Appearance;
  readonly set: (appearance: Appearance) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

/**
 * Keeps the appearance on the page, and on the device for the next start, so the page never
 * shows another theme first. Other tabs of the app follow a change.
 */
export function createAppearanceStore(window: Window, root: HTMLElement): AppearanceStore {
  const storage = safeStorage(window);
  let current = readAppearance(storage);
  const listeners = new Set<() => void>();
  applyAppearance(current, root);

  function show(next: Appearance): void {
    if (next.theme === current.theme && next.scheme === current.scheme) return;
    current = next;
    applyAppearance(current, root);
    for (const listener of listeners) listener();
  }

  window.addEventListener("storage", (event) => {
    if (event.key === storageKey) show(readAppearance(storage));
  });

  return {
    get: () => current,
    set: (appearance) => {
      try {
        storage.setItem(storageKey, JSON.stringify(appearance));
      } catch {
        // Without storage, the next start shows the default until the setting arrives.
      }
      show(appearance);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The local storage, or one that keeps nothing when the browser blocks it. */
function safeStorage(window: Window): Pick<Storage, "getItem" | "setItem"> {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}
