import { describe, expect, it } from "vitest";
import {
  applyAppearance,
  createAppearanceStore,
  readAppearance,
  themeOrDefault,
} from "./appearance.ts";
import { themes } from "./theme.ts";

function storage(value: string | null): Pick<Storage, "getItem"> {
  return { getItem: () => value };
}

describe("readAppearance", () => {
  it("reads a stored appearance", () => {
    expect(readAppearance(storage('{"theme":"ocean","scheme":"dark"}'))).toEqual({
      theme: "ocean",
      scheme: "dark",
    });
  });

  it("gives the default for each part that is missing or not valid", () => {
    expect(readAppearance(storage(null))).toEqual({ theme: "heat", scheme: "system" });
    expect(readAppearance(storage("not json"))).toEqual({ theme: "heat", scheme: "system" });
    expect(readAppearance(storage('{"theme":"toString","scheme":"dark"}'))).toEqual({
      theme: "heat",
      scheme: "dark",
    });
    expect(readAppearance(storage('{"theme":"dusk","scheme":"sepia"}'))).toEqual({
      theme: "dusk",
      scheme: "system",
    });
  });
});

describe("applyAppearance", () => {
  it("writes the colors of the theme and sets the color scheme", () => {
    const root = document.createElement("div");

    applyAppearance({ theme: "catppuccin", scheme: "dark" }, root);

    expect(root.style.getPropertyValue("--color-surface")).toBe(
      `light-dark(${themes.catppuccin.surface.light}, ${themes.catppuccin.surface.dark})`,
    );
    expect(root.style.colorScheme).toBe("dark");

    applyAppearance({ theme: "catppuccin", scheme: "system" }, root);
    expect(root.style.colorScheme).toBe("light dark");
  });
});

describe("createAppearanceStore", () => {
  it("shows a change at once and keeps it for the next start", () => {
    localStorage.clear();
    const root = document.createElement("div");
    const store = createAppearanceStore(window, root);
    let calls = 0;
    store.subscribe(() => {
      calls++;
    });

    store.set({ theme: "frost", scheme: "light" });

    expect(store.get()).toEqual({ theme: "frost", scheme: "light" });
    expect(root.style.colorScheme).toBe("light");
    expect(calls).toBe(1);
    expect(createAppearanceStore(window, document.createElement("div")).get()).toEqual({
      theme: "frost",
      scheme: "light",
    });
    localStorage.clear();
  });
});

describe("themeOrDefault", () => {
  it("shows a known theme, and the default for none or one of a newer app", () => {
    expect(themeOrDefault("tokyoNight")).toBe("tokyoNight");
    expect(themeOrDefault(null)).toBe("heat");
    expect(themeOrDefault("aurora")).toBe("heat");
  });
});

describe("the color of the browser bar", () => {
  const barColors = () =>
    [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((meta) => [
      meta.getAttribute("media"),
      meta.content,
    ]);

  it("follows the surface of the theme, for each color scheme of the system", () => {
    localStorage.clear();
    const store = createAppearanceStore(window, document.createElement("div"));

    store.set({ theme: "catppuccin", scheme: "system" });
    expect(barColors()).toEqual([
      ["(prefers-color-scheme: light)", "#eff1f5"],
      ["(prefers-color-scheme: dark)", "#1e1e2e"],
    ]);

    // A fixed choice gives one color for both.
    store.set({ theme: "catppuccin", scheme: "dark" });
    expect(barColors()).toEqual([
      ["(prefers-color-scheme: light)", "#1e1e2e"],
      ["(prefers-color-scheme: dark)", "#1e1e2e"],
    ]);
    localStorage.clear();
  });
});
