import { heatAt } from "../../model/selectors.ts";

export const reorderConfig = {
  /** A touch that stays still this long picks a row up. */
  holdMs: 400,
  /** A touch that moves further than this before the hold ends is a swipe or a scroll. */
  holdSlop: 10,
  /** Near the top or the bottom edge of the viewport, the page scrolls during a drag. */
  edgeSize: 72,
  /** The scroll speed at the very edge, in px per second. */
  maxScrollSpeed: 840,
  /**
   * The longest time that one scroll step counts, in ms. After a stall the page continues
   * and does not jump.
   */
  maxScrollStepMs: 250,
} as const satisfies Record<string, number>;

/** The slot of a dragged row: its index, and how far the slot is from the start slot, in px. */
export interface ReorderSlot {
  readonly to: number;
  readonly shift: number;
}

/**
 * The slot that a row dragged by `offset` px from index `from` moves to. `heights` are the
 * heights of the rows that can move, in px, in their order before the drag. Rows can have
 * different heights, for example with long titles. The row passes a neighbor when its edge
 * passes the middle of the neighbor.
 */
export function reorderSlot(heights: readonly number[], from: number, offset: number): ReorderSlot {
  let to = from;
  let shift = 0;
  const step = offset > 0 ? 1 : -1;
  for (;;) {
    const height = heights[to + step];
    if (height === undefined || step * (offset - shift) <= height / 2) break;
    to += step;
    shift += step * height;
  }
  return { to, shift };
}

/**
 * The rows as they look while the row at `from` moves to `to`. Heat follows position.
 * It returns the same array when nothing moves.
 */
export function previewMove<Row extends { readonly heat: number }>(
  rows: readonly Row[],
  from: number,
  to: number,
): readonly Row[] {
  const moved = rows[from];
  if (moved === undefined || from === to) return rows;
  const reordered = rows.filter((_, index) => index !== from);
  reordered.splice(to, 0, moved);
  return reordered.map((row, index) => ({ ...row, heat: heatAt(index, rows.length) }));
}

/** Px per second to scroll the page, negative upward, for a pointer at `clientY`. */
export function autoScrollSpeed(clientY: number, viewportHeight: number): number {
  const { edgeSize, maxScrollSpeed } = reorderConfig;
  const depth =
    clientY < edgeSize
      ? -(edgeSize - clientY)
      : clientY > viewportHeight - edgeSize
        ? clientY - (viewportHeight - edgeSize)
        : 0;
  const clamped = Math.max(-edgeSize, Math.min(edgeSize, depth));
  return (clamped / edgeSize) * maxScrollSpeed;
}

/**
 * The px to scroll the page in a frame that comes `elapsedMs` after the last frame. The
 * distance depends on the time, not on the frame rate: a busy or a 120 Hz screen scrolls
 * at the same speed as a 60 Hz screen.
 */
export function autoScrollDistance(
  clientY: number,
  viewportHeight: number,
  elapsedMs: number,
): number {
  const ms = Math.min(Math.max(elapsedMs, 0), reorderConfig.maxScrollStepMs);
  return (autoScrollSpeed(clientY, viewportHeight) * ms) / 1000;
}
