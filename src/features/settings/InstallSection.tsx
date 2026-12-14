import { useId, useRef } from "react";
import { useInstall, useInstallStore } from "../../app/install-context.tsx";
import buttons from "../../ui/buttons.module.css";
import { focusElement } from "../../ui/input-modality.ts";
import styles from "./InstallSection.module.css";
import settings from "./SettingsScreen.module.css";

/**
 * The install of the app, where the browser can do it. The installed app, and a browser that
 * cannot install it, have no section.
 */
export function InstallSection() {
  const store = useInstallStore();
  const install = useInstall();
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  if (install.kind === "unavailable") return null;

  return (
    <section
      ref={sectionRef}
      className={settings["section"]}
      aria-labelledby={headingId}
      // The section takes the focus when the Install button goes.
      tabIndex={-1}
    >
      <h2 id={headingId} className={settings["sectionHeading"]}>
        Install
      </h2>
      {install.kind === "prompt" && (
        <>
          <p className={settings["text"]}>Install Tasks to open it like your other apps.</p>
          <div className={settings["actions"]}>
            <button
              type="button"
              className={buttons["button"]}
              onClick={() => {
                void store.prompt().then(() => {
                  if (store.get().kind !== "prompt") {
                    focusElement(sectionRef.current, { preventScroll: true });
                  }
                });
              }}
            >
              Install Tasks
            </button>
          </div>
        </>
      )}
      {install.kind === "homeScreen" && (
        <>
          <p className={settings["text"]}>
            Add Tasks to your Home Screen to open it like your other apps.
          </p>
          <ol className={styles["steps"]}>
            <li>
              Tap Share
              <svg
                className={styles["icon"]}
                viewBox="0 0 24 24"
                width="20"
                height="20"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M12 14V3M8 7l4-4 4 4M8 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1" />
              </svg>
              . In Safari, it can be in the More menu (⋯).
            </li>
            <li>Tap Add to Home Screen.</li>
            <li>Tap Add.</li>
          </ol>
        </>
      )}
      <p className={settings["muted"]} role="status">
        {install.kind === "installed"
          ? "Tasks is installed on this device."
          : install.kind === "dismissed"
            ? "To install Tasks later, use the menu of the browser."
            : ""}
      </p>
    </section>
  );
}
