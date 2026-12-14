import { describe, expect, it } from "vitest";
import { applyMutation } from "../../model/apply.ts";
import * as commands from "../../model/commands.ts";
import { displayLists, openTasks, type DisplayList } from "../../model/selectors.ts";
import {
  emptyState,
  type IsoTimestamp,
  type ListId,
  type OrderKey,
  type TaskId,
} from "../../model/types.ts";
import {
  switcherOptions,
  switcherTasks,
  type FoundTask,
  type SwitcherOption,
} from "./switcher-options.ts";

function lists(...titles: string[]): DisplayList[] {
  const time = "2026-11-24T00:00:00.000Z" as IsoTimestamp;
  return titles.map((title, index) => ({
    list: {
      id: `list-${String(index)}` as ListId,
      title,
      order: String(index) as OrderKey,
      createdAt: time,
      updatedAt: time,
      deletedAt: null,
    },
    heat: 0,
    openCount: 0,
    completedCount: 0,
  }));
}

/** Open tasks of a list with this title, as the switcher gets them. */
function tasks(listTitle: string, ...titles: string[]): FoundTask[] {
  const list = lists(listTitle)[0];
  if (list === undefined) throw new Error("Setup failed.");
  const time = "2026-11-24T00:00:00.000Z" as IsoTimestamp;
  return titles.map((title, index) => ({
    task: {
      id: `task-${String(index)}` as TaskId,
      listId: list.list.id,
      title,
      order: String(index) as OrderKey,
      completedAt: null,
      createdAt: time,
      updatedAt: time,
      deletedAt: null,
    },
    list,
  }));
}

function labels(options: readonly SwitcherOption[]): string[] {
  return options.map((option) =>
    option.kind === "list"
      ? option.item.list.title
      : option.kind === "task"
        ? `task: ${option.item.task.title}`
        : `create: ${option.title}`,
  );
}

describe("switcherOptions", () => {
  const all = lists("Groceries", "Work", "Gifts", "Homework");

  it("shows all lists in their order for an empty search", () => {
    const found = tasks("Groceries", "Milk");
    expect(labels(switcherOptions(all, found, ""))).toEqual([
      "Groceries",
      "Work",
      "Gifts",
      "Homework",
    ]);
    expect(labels(switcherOptions(all, found, "   "))).toEqual([
      "Groceries",
      "Work",
      "Gifts",
      "Homework",
    ]);
  });

  it("finds the text anywhere in a title, in any case, and offers a new list", () => {
    expect(labels(switcherOptions(all, [], " ORK"))).toEqual(["Work", "Homework", "create: ORK"]);
  });

  it("offers no new list when a title is the same as the search", () => {
    expect(labels(switcherOptions(all, [], "gifts "))).toEqual(["Gifts"]);
    expect(labels(switcherOptions(all, [], "WORK"))).toEqual(["Work", "Homework"]);
  });

  it("offers only a new list when no title matches", () => {
    expect(labels(switcherOptions(all, [], "  Trip to Rome "))).toEqual(["create: Trip to Rome"]);
  });

  it("has no options without lists and without a search", () => {
    expect(switcherOptions([], [], "")).toEqual([]);
  });

  it("finds tasks after the lists, and offers a new list last", () => {
    const found = tasks("Groceries", "Book a trip", "Milk", "Read the work book");

    expect(labels(switcherOptions(all, found, "BOOK"))).toEqual([
      "task: Book a trip",
      "task: Read the work book",
      "create: BOOK",
    ]);
    expect(labels(switcherOptions(all, found, "work"))).toEqual([
      "Work",
      "Homework",
      "task: Read the work book",
    ]);
  });
});

describe("switcherTasks", () => {
  it("gives the open tasks in the order of their lists first, then the completed tasks", () => {
    let id = 0;
    const context: commands.CommandContext = {
      now: () => new Date(Date.UTC(2026, 10, 16, 10, 0, id)).toISOString(),
      newId: () => `id-${String(id++).padStart(6, "0")}`,
    };
    let state = emptyState;
    const groceries = commands.createList(state, context, 0, "Groceries");
    state = applyMutation(state, groceries);
    const work = commands.createList(state, context, 1, "Work");
    state = applyMutation(state, work);
    for (const [listId, titles] of [
      [groceries.listId, ["Milk", "Bread"]],
      [work.listId, ["Report"]],
    ] as const) {
      titles.forEach((title, index) => {
        state = applyMutation(state, commands.createTask(state, context, listId, index, title));
      });
    }
    const milk = openTasks(state, groceries.listId)[0];
    if (milk === undefined) throw new Error("Setup failed.");
    state = applyMutation(state, commands.completeTask(context, milk.id));

    const found = switcherTasks(state, displayLists(state));

    expect(found.map(({ task, list }) => [task.title, list.list.title])).toEqual([
      ["Bread", "Groceries"],
      ["Report", "Work"],
      ["Milk", "Groceries"],
    ]);
  });
});
