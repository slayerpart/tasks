import type { ListId, State, Task, TaskId, TaskList } from "./types.ts";

/** The visible lists and tasks that are new or different in a state. */
export interface StateChanges {
  readonly listIds: readonly ListId[];
  readonly taskIds: readonly TaskId[];
}

/**
 * Only changes that the user sees count. A new time alone is not one. A row that was not there
 * or was deleted before is new.
 */
function listChanged(before: TaskList | undefined, after: TaskList): boolean {
  return before?.deletedAt !== null || before.title !== after.title || before.order !== after.order;
}

function taskChanged(before: Task | undefined, after: Task): boolean {
  return (
    before?.deletedAt !== null ||
    before.listId !== after.listId ||
    before.title !== after.title ||
    before.order !== after.order ||
    before.completedAt !== after.completedAt
  );
}

/** The visible lists and tasks of `after` that `before` does not have, or has otherwise. */
export function changesBetween(before: State, after: State): StateChanges {
  return {
    listIds: [...after.lists.values()]
      .filter((list) => list.deletedAt === null && listChanged(before.lists.get(list.id), list))
      .map((list) => list.id),
    taskIds: [...after.tasks.values()]
      .filter((task) => task.deletedAt === null && taskChanged(before.tasks.get(task.id), task))
      .map((task) => task.id),
  };
}
