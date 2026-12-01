import { useState } from "react";

interface Pulse<Id> {
  /** A new number for each pulse of the row, or null when the row has no pulse. */
  readonly keyFor: (id: Id) => number | null;
  /** Lets these rows light up one time, so the user sees what changed. */
  readonly pulse: (ids: readonly Id[]) => void;
}

/** The rows that light up after a change that the user did not make in them just now. */
export function usePulse<Id>(): Pulse<Id> {
  const [current, setCurrent] = useState<{ ids: ReadonlySet<Id>; key: number } | null>(null);
  return {
    keyFor: (id) => (current?.ids.has(id) === true ? current.key : null),
    pulse: (ids) => {
      if (ids.length === 0) return;
      setCurrent((previous) => ({ ids: new Set(ids), key: (previous?.key ?? 0) + 1 }));
    },
  };
}
