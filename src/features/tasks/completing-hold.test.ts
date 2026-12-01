import { describe, expect, it } from "vitest";
import { heatAt, type DisplayTask } from "../../model/selectors.ts";
import type { ListId, OrderKey, Task, TaskId } from "../../model/types.ts";
import { holdInPlace } from "./completing-hold.ts";

function task(id: string, completed = false): Task {
  const at = "2026-11-30T10:00:00.000Z";
  return {
    id: id as TaskId,
    listId: "list" as ListId,
    title: id,
    order: id as OrderKey,
    completedAt: completed ? at : null,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  };
}

function display(openTitles: readonly string[], completedTitles: readonly string[]) {
  return [
    ...openTitles.map((title, index): DisplayTask => ({
      kind: "open",
      task: task(title),
      heat: heatAt(index, openTitles.length),
    })),
    ...completedTitles.map((title): DisplayTask => ({
      kind: "completed",
      task: task(title, true),
    })),
  ];
}

describe("holdInPlace", () => {
  it("puts a held task back in its place, with the heat that it had", () => {
    const shown = holdInPlace(display(["A", "C"], ["B", "D"]), new Set(["B" as TaskId]));

    expect(shown.map((item) => [item.kind, item.task.title])).toEqual([
      ["open", "A"],
      ["completing", "B"],
      ["open", "C"],
      ["completed", "D"],
    ]);
    expect(shown.map((item) => (item.kind === "completed" ? null : item.heat))).toEqual([
      heatAt(0, 3),
      heatAt(1, 3),
      heatAt(2, 3),
      null,
    ]);
  });

  it("changes nothing without a held completed task", () => {
    const items = display(["A"], ["B"]);

    expect(holdInPlace(items, new Set())).toBe(items);
    // A held task that the user opened again is an open task.
    expect(holdInPlace(items, new Set(["A" as TaskId]))).toBe(items);
  });
});
