import { completedTasks, openTasks, type DisplayList } from "../../model/selectors.ts";
import type { State, Task } from "../../model/types.ts";

/** A task that the switcher can find, with its list. */
export interface FoundTask {
  readonly task: Task;
  readonly list: DisplayList;
}

/** An option of the list switcher: a list, a task, or a new list with the text of the search. */
export type SwitcherOption =
  | { readonly kind: "list"; readonly item: DisplayList }
  | { readonly kind: "task"; readonly item: FoundTask }
  | { readonly kind: "create"; readonly title: string };

function comparable(text: string): string {
  return text.trim().toLocaleLowerCase();
}

/**
 * The tasks of these lists: first the open tasks, in the order of their lists and in their own
 * order, then the completed tasks.
 */
export function switcherTasks(state: State, lists: readonly DisplayList[]): FoundTask[] {
  const open = lists.flatMap((list) =>
    openTasks(state, list.list.id).map((task) => ({ task, list })),
  );
  const completed = lists.flatMap((list) =>
    completedTasks(state, list.list.id).map((task) => ({ task, list })),
  );
  return [...open, ...completed];
}

/**
 * The lists whose title contains the search text, in their own order, and then the tasks whose
 * title contains it. An empty search shows only the lists. When no list title is the same as
 * the text, the last option creates a list with it.
 */
export function switcherOptions(
  lists: readonly DisplayList[],
  tasks: readonly FoundTask[],
  search: string,
): SwitcherOption[] {
  const text = search.trim();
  const needle = comparable(text);
  const matches = lists.filter(({ list }) => comparable(list.title).includes(needle));
  const options: SwitcherOption[] = matches.map((item) => ({ kind: "list", item }));
  if (text === "") return options;
  for (const item of tasks) {
    if (comparable(item.task.title).includes(needle)) options.push({ kind: "task", item });
  }
  if (!matches.some(({ list }) => comparable(list.title) === needle)) {
    options.push({ kind: "create", title: text });
  }
  return options;
}
