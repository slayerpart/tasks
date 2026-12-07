import { useId } from "react";
import { useAppSnapshot, useAppStore } from "../../app/store-context.tsx";
import * as commands from "../../model/commands.ts";
import { themeOrDefault } from "../../theme/appearance.ts";
import { useAppearance, useAppearanceStore } from "../../theme/appearance-context.tsx";
import {
  themeNames,
  themes,
  themeToCssVariables,
  type ColorScheme,
  type ThemeId,
} from "../../theme/theme.ts";
import styles from "./AppearanceSection.module.css";
import settings from "./SettingsScreen.module.css";

const schemeNames = {
  system: "System",
  light: "Light",
  dark: "Dark",
} as const satisfies Record<ColorScheme, string>;

/** The heat of the rows in the small preview of a theme. */
const previewHeats = [0, 0.5, 1] as const;

/**
 * The look of the app. The theme syncs to all devices of the account. Light or dark is a choice
 * of each device, because a phone and a laptop often differ.
 */
export function AppearanceSection() {
  const store = useAppStore();
  const { state } = useAppSnapshot();
  const appearance = useAppearanceStore();
  const { scheme } = useAppearance();
  const theme = themeOrDefault(state.settings.theme);
  const headingId = useId();
  const themeName = useId();
  const schemeName = useId();

  function chooseTheme(id: ThemeId): void {
    store.dispatch(commands.setTheme(commands.browserCommandContext, id));
  }

  return (
    <section className={settings["section"]} aria-labelledby={headingId}>
      <h2 id={headingId} className={settings["sectionHeading"]}>
        Appearance
      </h2>
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>Theme</legend>
        <div className={styles["themes"]}>
          {(Object.keys(themes) as ThemeId[]).map((id) => (
            <label key={id} className={styles["theme"]}>
              <input
                type="radio"
                className={styles["radio"]}
                name={themeName}
                value={id}
                checked={id === theme}
                onChange={() => {
                  chooseTheme(id);
                }}
              />
              {/* The card shows the theme in its own colors, in the light or dark scheme. */}
              <span className={styles["card"]} style={themeToCssVariables(themes[id])}>
                <span className={styles["rows"]} aria-hidden="true">
                  {previewHeats.map((heat) => (
                    <span key={heat} className={styles["row"]} style={{ "--heat": heat }} />
                  ))}
                </span>
                <span className={styles["name"]}>{themeNames[id]}</span>
              </span>
              <svg
                className={styles["check"]}
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M6 12.5l4 4 8-9" />
              </svg>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className={styles["group"]}>
        <legend className={styles["legend"]}>Light or dark</legend>
        <div className={styles["schemes"]}>
          {(Object.keys(schemeNames) as ColorScheme[]).map((id) => (
            <label key={id} className={styles["scheme"]}>
              <input
                type="radio"
                className={styles["radio"]}
                name={schemeName}
                value={id}
                checked={id === scheme}
                onChange={() => {
                  appearance.set({ ...appearance.get(), scheme: id });
                }}
              />
              <span className={styles["schemeName"]}>{schemeNames[id]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
