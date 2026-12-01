import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { byOrder, heatAt, type DisplayTask } from "../../model/selectors.ts";
import type { Task, TaskId } from "../../model/types.ts";

/**
 * How long a task that the user completed stays in its place. The user sees the change there,
 * and then sees the task move to the completed tasks. The data changes at once.
 */
export const completeHoldMs = 280;

/** A task as the screen shows it. A completed task in its hold keeps its place and heat. */
export type ShownTask =
  DisplayTask | { readonly kind: "completing"; readonly task: Task; readonly heat: number };

/** The tasks with each held completed task back in its place among the open tasks. */
export function holdInPlace(
  items: readonly DisplayTask[],
  held: ReadonlySet<TaskId>,
): readonly ShownTask[] {
  const isHeld = (item: DisplayTask) => item.kind === "completed" && held.has(item.task.id);
  if (!items.some(isHeld)) return items;
  const inPlace = items
    .filter((item) => item.kind === "open" || isHeld(item))
    .sort((a, b) => byOrder(a.task, b.task));
  return [
    ...inPlace.map((item, index): ShownTask => {
      const heat = heatAt(index, inPlace.length);
      return item.kind === "open"
        ? { ...item, heat }
        : { kind: "completing", task: item.task, heat };
    }),
    ...items.filter((item) => item.kind === "completed" && !isHeld(item)),
  ];
}

interface CompletingHold {
  readonly held: ReadonlySet<TaskId>;
  /** Keeps a task that the user just completed in its place for a short time. */
  readonly hold: (taskId: TaskId) => void;
  /** Ends all holds at once, for example before a change that counts places. */
  readonly releaseAll: () => void;
}

/**
 * The completed tasks that stay in their place for now. `onRelease` runs after each hold, when
 * the page shows the task in its new place.
 */
export function useCompletingHold(onRelease: (taskId: TaskId) => void): CompletingHold {
  const [held, setHeld] = useState<ReadonlySet<TaskId>>(() => new Set());
  const timers = useRef(new Map<TaskId, number>());
  // A timer calls the newest callback, which sees the newest render.
  const released = useRef(onRelease);
  useEffect(() => {
    released.current = onRelease;
  });

  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running.values()) window.clearTimeout(timer);
    };
  }, []);

  return {
    held,
    hold: (taskId) => {
      window.clearTimeout(timers.current.get(taskId));
      setHeld((current) => new Set(current).add(taskId));
      timers.current.set(
        taskId,
        window.setTimeout(() => {
          timers.current.delete(taskId);
          // The task is in its new place when the callback runs.
          flushSync(() => {
            setHeld((current) => {
              const next = new Set(current);
              next.delete(taskId);
              return next;
            });
          });
          released.current(taskId);
        }, completeHoldMs),
      );
    },
    releaseAll: () => {
      if (timers.current.size === 0) return;
      for (const timer of timers.current.values()) window.clearTimeout(timer);
      timers.current.clear();
      setHeld(new Set());
    },
  };
}
