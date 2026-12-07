import { describe, expect, it } from "vitest";
import { changesBetween } from "./changes.ts";
import type { ListId, OrderKey, State, Task, TaskId, TaskList } from "./types.ts";

const at = "2026-11-30T10:00:00.000Z";
const later = "2026-11-30T11:00:00.000Z";

function list(id: string, change: Partial<TaskList> = {}): TaskList {
  return {
    id: id as ListId,
    title: id,
    order: "a" as OrderKey,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    ...change,
  };
}

function task(id: string, change: Partial<Task> = {}): Task {
  return {
    id: id as TaskId,
    listId: "L" as ListId,
    title: id,
    order: "a" as OrderKey,
    completedAt: null,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    ...change,
  };
}

function state(lists: readonly TaskList[], tasks: readonly Task[]): State {
  return {
    lists: new Map(lists.map((item) => [item.id, item])),
    tasks: new Map(tasks.map((item) => [item.id, item])),
    settings: { theme: null },
  };
}

describe("changesBetween", () => {
  it("finds new, changed and restored rows, but not deleted or unchanged ones", () => {
    const before = state(
      [list("Home"), list("Work"), list("Old", { deletedAt: at })],
      [task("Milk"), task("Bread"), task("Eggs"), task("Tea"), task("Gone", { deletedAt: at })],
    );
    const after = state(
      [list("Home"), list("Work", { title: "Office" }), list("Old"), list("New")],
      [
        task("Milk", { updatedAt: later }),
        task("Bread", { completedAt: later }),
        task("Eggs", { order: "b" as OrderKey }),
        task("Tea", { deletedAt: later }),
        task("Gone"),
        task("Jam"),
      ],
    );

    expect(changesBetween(before, after)).toEqual({
      listIds: ["Work", "Old", "New"],
      taskIds: ["Bread", "Eggs", "Gone", "Jam"],
    });
  });

  it("finds a task that moved to another list", () => {
    expect(
      changesBetween(
        state([], [task("Milk")]),
        state([], [task("Milk", { listId: "M" as ListId })]),
      ),
    ).toEqual({ listIds: [], taskIds: ["Milk"] });
  });
});
