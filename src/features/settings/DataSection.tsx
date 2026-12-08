import { useId } from "react";
import { useAppSnapshot } from "../../app/store-context.tsx";
import buttons from "../../ui/buttons.module.css";
import { downloadCopy } from "../../ui/download.ts";
import settings from "./SettingsScreen.module.css";

/** A copy of the lists, which the user keeps without the app. */
export function DataSection() {
  const { state } = useAppSnapshot();
  const headingId = useId();

  return (
    <section className={settings["section"]} aria-labelledby={headingId}>
      <h2 id={headingId} className={settings["sectionHeading"]}>
        Your data
      </h2>
      <p className={settings["text"]}>Save all lists and tasks of this device as a JSON file.</p>
      <div className={settings["actions"]}>
        <button
          type="button"
          className={buttons["button"]}
          onClick={() => {
            downloadCopy(state);
          }}
        >
          Download a copy
        </button>
      </div>
    </section>
  );
}
