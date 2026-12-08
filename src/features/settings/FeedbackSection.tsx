import { useId } from "react";
import { useFeedbackSettings, useFeedbackSettingsStore } from "../../feedback/feedback-context.tsx";
import { useInputMode } from "../../ui/use-input-mode.ts";
import styles from "./FeedbackSection.module.css";
import settings from "./SettingsScreen.module.css";

/** Sounds and haptics of this device. Only touch screens have haptics. */
export function FeedbackSection() {
  const store = useFeedbackSettingsStore();
  const current = useFeedbackSettings();
  const inputMode = useInputMode();
  const headingId = useId();

  return (
    <section className={settings["section"]} aria-labelledby={headingId}>
      <h2 id={headingId} className={settings["sectionHeading"]}>
        Feedback
      </h2>
      <label className={styles["option"]}>
        <span>Sounds</span>
        <input
          type="checkbox"
          role="switch"
          className={styles["switch"]}
          checked={current.sounds}
          onChange={(event) => {
            store.set({ ...store.get(), sounds: event.target.checked });
          }}
        />
      </label>
      {inputMode === "touch" && (
        <label className={styles["option"]}>
          <span>Haptics</span>
          <input
            type="checkbox"
            role="switch"
            className={styles["switch"]}
            checked={current.haptics}
            onChange={(event) => {
              store.set({ ...store.get(), haptics: event.target.checked });
            }}
          />
        </label>
      )}
      <p className={settings["muted"]}>These choices stay on this device.</p>
    </section>
  );
}
