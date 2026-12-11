import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import type { ListId } from "../../model/types.ts";
import { transitionTiming } from "../../ui/ScreenTransition.tsx";

/** A value that changed while the screen was away changes when the screen has come in. */
const arriveDelayMs = transitionTiming.enterDelayMs + transitionTiming.enterMs;

/**
 * The value of a list to show now. When the value changed on another screen, this is first the
 * value from `lastShown`, and then the new value after the lists screen has come in, so the user
 * sees the change. With reduced motion, it is the new value at once.
 */
export function useArrivedValue<T>(lastShown: Map<ListId, T>, listId: ListId, value: T): T {
  const reducedMotion = useReducedMotion();
  const [from] = useState(() => lastShown.get(listId));
  const [arrived, setArrived] = useState(
    () => from === undefined || from === value || reducedMotion === true,
  );

  useEffect(() => {
    lastShown.set(listId, value);
  }, [lastShown, listId, value]);
  useEffect(() => {
    if (arrived) return;
    const timer = window.setTimeout(() => {
      setArrived(true);
    }, arriveDelayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [arrived]);

  return arrived ? value : (from ?? value);
}
