import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { useEffect, useState } from "react";
import type { ListId } from "../../model/types.ts";
import { rowSpring } from "../../ui/motion.ts";
import { transitionTiming } from "../../ui/ScreenTransition.tsx";
import styles from "../rows/rows.module.css";

/** The counts that the lists screen showed last in this session. */
const lastShown = new Map<ListId, number>();

/** A count that changed while the screen was away rolls when the screen has come in. */
const arriveDelayMs = transitionTiming.enterDelayMs + transitionTiming.enterMs;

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
  const reducedMotion = useReducedMotion();
  const [from] = useState(() => lastShown.get(listId));
  const [arrived, setArrived] = useState(
    () => from === undefined || from === value || reducedMotion === true,
  );
  const shown = arrived ? value : (from ?? value);
  const [last, setLast] = useState<{ shown: number; direction: Direction }>({
    shown,
    direction: 1,
  });
  if (last.shown !== shown) setLast({ shown, direction: shown < last.shown ? -1 : 1 });

  useEffect(() => {
    lastShown.set(listId, value);
  }, [listId, value]);
  useEffect(() => {
    if (arrived) return;
    const timer = window.setTimeout(() => {
      setArrived(true);
    }, arriveDelayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [arrived]);

  return (
    <span className={styles["count"]} aria-hidden="true">
      <AnimatePresence initial={false} custom={last.direction}>
        {shown > 0 && (
          <motion.span
            key={shown}
            custom={last.direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={rowSpring}
          >
            {shown}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
