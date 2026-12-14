import type { ListId } from "../../model/types.ts";
import styles from "../rows/rows.module.css";
import { useArrivedValue } from "./use-arrived-value.ts";

/** The shares that the lists screen showed last in this session. */
const lastShown = new Map<ListId, number>();

interface ProgressBarProps {
  readonly listId: ListId;
  /** The share of completed tasks, from 0 to 1. */
  readonly value: number;
}

/**
 * A thin line along the bottom edge of a list that grows with the share of completed tasks,
 * also when the user completed them on another screen. At 100%, it fills the row and then
 * fades, because a check mark tells that the list is done. A full line would look like a border
 * between rows. Screen readers get the progress from the count text of the row.
 */
export function ProgressBar({ listId, value }: ProgressBarProps) {
  const shown = useArrivedValue(lastShown, listId, value);
  return (
    <span
      className={styles["progress"]}
      style={{ "--progress": shown }}
      data-full={shown >= 1 || undefined}
      aria-hidden="true"
    />
  );
}
