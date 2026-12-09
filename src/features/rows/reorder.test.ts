import { describe, expect, it } from "vitest";
import {
  autoScrollDistance,
  autoScrollSpeed,
  previewMove,
  reorderConfig,
  reorderSlot,
} from "./reorder.ts";

describe("reorderSlot", () => {
  const four = [64, 64, 64, 64];

  it("moves one slot per row height, rounded to the nearest slot", () => {
    expect(reorderSlot(four, 1, 0)).toEqual({ to: 1, shift: 0 });
    expect(reorderSlot(four, 1, 31)).toEqual({ to: 1, shift: 0 });
    expect(reorderSlot(four, 1, 33)).toEqual({ to: 2, shift: 64 });
    expect(reorderSlot(four, 1, -70)).toEqual({ to: 0, shift: -64 });
  });

  it("stays among the rows that can move", () => {
    expect(reorderSlot(four, 1, -500)).toEqual({ to: 0, shift: -64 });
    expect(reorderSlot(four, 1, 500)).toEqual({ to: 3, shift: 128 });
  });

  it("passes a tall row at the middle of that row", () => {
    // The second row has a title of three lines.
    const heights = [64, 112, 64];

    expect(reorderSlot(heights, 0, 55).to).toBe(0);
    expect(reorderSlot(heights, 0, 57)).toEqual({ to: 1, shift: 112 });
    expect(reorderSlot(heights, 0, 112 + 33)).toEqual({ to: 2, shift: 176 });
    expect(reorderSlot(heights, 2, -55).to).toBe(2);
    expect(reorderSlot(heights, 2, -57)).toEqual({ to: 1, shift: -112 });
    expect(reorderSlot(heights, 2, -(112 + 31)).to).toBe(1);
    expect(reorderSlot(heights, 2, -(112 + 33))).toEqual({ to: 0, shift: -176 });
  });

  it("gives a slot whose distance is the height of the rows that the row passed", () => {
    const heights = [64, 88, 112, 64];

    const { to, shift } = reorderSlot(heights, 3, -1000);

    expect(to).toBe(0);
    expect(shift).toBe(-(64 + 88 + 112));
  });
});

describe("previewMove", () => {
  it("moves the row and gives each row the heat of its new position", () => {
    const rows = ["A", "B", "C"].map((name) => ({ name, heat: 0 }));

    const preview = previewMove(rows, 0, 2);

    expect(preview.map(({ name, heat }) => [name, heat])).toEqual([
      ["B", 0],
      ["C", 0.2],
      ["A", 0.4],
    ]);
  });

  it("returns the same rows when nothing moves", () => {
    const rows = [{ heat: 0 }, { heat: 0.2 }];

    expect(previewMove(rows, 1, 1)).toBe(rows);
  });
});

describe("autoScrollSpeed", () => {
  it("scrolls only near an edge, faster closer to it", () => {
    expect(autoScrollSpeed(400, 800)).toBe(0);
    expect(autoScrollSpeed(reorderConfig.edgeSize / 2, 800)).toBeLessThan(0);
    expect(autoScrollSpeed(0, 800)).toBe(-reorderConfig.maxScrollSpeed);
    expect(autoScrollSpeed(800, 800)).toBe(reorderConfig.maxScrollSpeed);
    expect(autoScrollSpeed(2000, 800)).toBe(reorderConfig.maxScrollSpeed);
  });
});

describe("autoScrollDistance", () => {
  /** The px that the page scrolls in one second at this frame rate. */
  function scrolledInASecond(framesPerSecond: number): number {
    let distance = 0;
    for (let frame = 0; frame < framesPerSecond; frame++) {
      distance += autoScrollDistance(790, 800, 1000 / framesPerSecond);
    }
    return distance;
  }

  it("scrolls the same distance at each frame rate", () => {
    const expected = autoScrollSpeed(790, 800);

    expect(scrolledInASecond(60)).toBeCloseTo(expected);
    expect(scrolledInASecond(120)).toBeCloseTo(expected);
    expect(scrolledInASecond(15)).toBeCloseTo(expected);
  });

  it("does not jump after a stall", () => {
    expect(autoScrollDistance(800, 800, 2000)).toBe(
      (reorderConfig.maxScrollSpeed * reorderConfig.maxScrollStepMs) / 1000,
    );
  });
});
