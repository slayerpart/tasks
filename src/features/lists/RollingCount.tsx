import { AnimatePresence, m, type Variants } from "motion/react";
import { useState } from "react";
import type { ListId } from "../../model/types.ts";
import { rowSpring } from "../../ui/motion.ts";
import styles from "../rows/rows.module.css";
import { useArrivedValue } from "./use-arrived-value.ts";

/** The counts that the lists screen showed last in this session. */
const lastShown = new Map<ListId, number>();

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
}

/**
 * The number of open tasks of a list. When it changes, the old number rolls out and the new
 * one rolls in, also when the user changed it on another screen. Screen readers get the number
 * from a text next to it.
 */
export function RollingCount({ listId, value }: RollingCountProps) {
  const shown = useArrivedValue(lastShown, listId, value);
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
      </AnimatePresence>
    </span>
  );
}
