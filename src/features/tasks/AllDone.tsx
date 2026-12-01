import { AnimatePresence, motion } from "motion/react";
import { rowSpring } from "../../ui/motion.ts";
import type { InputMode } from "../../ui/use-input-mode.ts";
import styles from "../rows/rows.module.css";

interface AllDoneProps {
  readonly mode: InputMode;
  readonly shown: boolean;
}

/**
 * Tells that a list has no open tasks left. It comes in when the user completes the last open
 * task. A list that the user opens with all tasks done shows it at once. Like the tips, it sits
 * below the list with a mouse and in the center of the viewport on touch screens.
 */
export function AllDone({ mode, shown }: AllDoneProps) {
  return (
    <AnimatePresence initial={false}>
      {shown && (
        <motion.p
          key="all-done"
          className={styles["allDone"]}
          data-mode={mode}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={rowSpring}
        >
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="10" />
            <path d="M7.5 12.5l3 3 6-6.5" />
          </svg>
          All done
        </motion.p>
      )}
    </AnimatePresence>
  );
}
