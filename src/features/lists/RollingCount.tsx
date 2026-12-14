import { AnimatePresence, m, useReducedMotion, type Variants } from "motion/react";
import { useState } from "react";
import type { ListId } from "../../model/types.ts";
import { rowSpring } from "../../ui/motion.ts";
import styles from "../rows/rows.module.css";
import { useArrivedValue } from "./use-arrived-value.ts";

/** The counts that the lists screen showed last in this session. */
const lastShown = new Map<ListId, number>();
/** The lists that the lists screen showed as done last in this session. */
const lastDone = new Map<ListId, boolean>();

/** The check mark draws after the old number has started to roll out. */
const drawTransition = { duration: 0.38, delay: 0.12, ease: "easeOut" } as const;

/** 1 when the count goes up, -1 when it goes down. */
type Direction = 1 | -1;

// A higher number comes in from below, a lower number from above.
const variants: Variants = {
  enter: (direction: Direction) => ({ y: `${String(100 * direction)}%`, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: Direction) => ({ y: `${String(-100 * direction)}%`, opacity: 0 }),
};

interface RollingCountProps {
  readonly listId: ListId;
  /** The number of open tasks. A list without open tasks shows no number. */
  readonly value: number;
  /** True when all tasks of the list are done. A check mark then takes the place of the number. */
  readonly done: boolean;
}

// The check mark draws itself when it comes in, and fades when the list has open tasks again.
const checkVariants: Variants = {
  enter: { opacity: 1 },
  center: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
};

/**
 * The number of open tasks of a list. When it changes, the old number rolls out and the new
 * one rolls in, also when the user changed it on another screen. A done list shows a check mark
 * that draws itself. Screen readers get the number from a text next to it.
 */
export function RollingCount({ listId, value, done }: RollingCountProps) {
  const reducedMotion = useReducedMotion();
  const shown = useArrivedValue(lastShown, listId, value);
  const shownDone = useArrivedValue(lastDone, listId, done);
  const [last, setLast] = useState<{ shown: number; direction: Direction }>({
    shown,
    direction: 1,
  });
  if (last.shown !== shown) setLast({ shown, direction: shown < last.shown ? -1 : 1 });

  return (
    <span className={styles["count"]} aria-hidden="true">
      <AnimatePresence initial={false} custom={last.direction}>
        {shown > 0 && (
          <m.span
            key={shown}
            custom={last.direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={rowSpring}
          >
            {shown}
          </m.span>
        )}
        {shown === 0 && shownDone && (
          <m.svg
            key="done"
            className={styles["doneMark"]}
            // A tight box, so the check ends where the digits end.
            viewBox="4 4 16 16"
            variants={checkVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <m.path
              d="M5.5 12.5l4.25 4.25L18.5 8"
              variants={{
                enter: { pathLength: 0 },
                center: {
                  pathLength: 1,
                  transition: reducedMotion === true ? { duration: 0 } : drawTransition,
                },
              }}
            />
          </m.svg>
        )}
      </AnimatePresence>
    </span>
  );
}
