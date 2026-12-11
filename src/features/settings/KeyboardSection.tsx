import { useId, useState } from "react";
import buttons from "../../ui/buttons.module.css";
import { useInputMode } from "../../ui/use-input-mode.ts";
import { ShortcutsDialog } from "../shortcuts/ShortcutsDialog.tsx";
import settings from "./SettingsScreen.module.css";

/** The keyboard shortcuts. A touch device has no keyboard to use them, so it has no section. */
export function KeyboardSection() {
  const headingId = useId();
  const inputMode = useInputMode();
  const [open, setOpen] = useState(false);
  if (inputMode === "touch") return null;

  return (
    <section className={settings["section"]} aria-labelledby={headingId}>
      <h2 id={headingId} className={settings["sectionHeading"]}>
        Keyboard
      </h2>
      <p className={settings["text"]}>Press ? to see all shortcuts.</p>
      <div className={settings["actions"]}>
        <button
          type="button"
          className={buttons["button"]}
          onClick={() => {
            setOpen(true);
          }}
        >
          Keyboard shortcuts
        </button>
      </div>
      <ShortcutsDialog
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </section>
  );
}
