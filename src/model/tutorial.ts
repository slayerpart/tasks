import { applyMutation } from "./apply.ts";
import * as commands from "./commands.ts";
import type { Mutation } from "./mutations.ts";
import type { State } from "./types.ts";

/** How the device is most likely used, so the tutorial names the right gestures. */
export type TutorialMode = "touch" | "pointer";

export const tutorialListTitle = "Getting started";

/** One task for each gesture. A row shows about 26 characters on a phone. */
export const tutorialTasks = {
  touch: [
    "Swipe right to complete",
    "Swipe left to delete",
    "Tap a task to edit it",
    "Hold, then drag to reorder",
    "Pull down to add a task",
    "Pinch in for your lists",
  ],
  pointer: [
    "Hover a task, click ○ to complete",
    "Click × to delete a task",
    "Click a task to edit it",
    "Drag ≡ to reorder",
    "Press N to add a task",
    "Press Esc for your lists",
  ],
} as const satisfies Record<TutorialMode, readonly string[]>;

/**
 * The changes that give a new device its first list: a list that teaches the gestures. The
 * user completes or deletes its tasks while reading them.
 */
export function tutorialMutations(
  state: State,
  context: commands.CommandContext,
  mode: TutorialMode,
): readonly Mutation[] {
  const list = commands.createList(state, context, 0, tutorialListTitle);
  const mutations: Mutation[] = [list];
  let next = applyMutation(state, list);
  tutorialTasks[mode].forEach((title, index) => {
    const task = commands.createTask(next, context, list.listId, index, title);
    mutations.push(task);
    next = applyMutation(next, task);
  });
  return mutations;
}

/** True when the changes are only the creation of the tutorial, so the user never used it. */
export function isUntouchedTutorial(mutations: readonly Mutation[]): boolean {
  const [list, ...tasks] = mutations;
  if (list?.type !== "createList" || list.title !== tutorialListTitle) return false;
  const titles = tasks.map((task) =>
    task.type === "createTask" && task.listId === list.listId ? task.title : null,
  );
  return Object.values(tutorialTasks).some(
    (expected) =>
      titles.length === expected.length && titles.every((title, i) => title === expected[i]),
  );
}
