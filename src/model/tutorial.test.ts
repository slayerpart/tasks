import { describe, expect, it } from "vitest";
import { testContext } from "../test/random-steps.ts";
import { applyMutation } from "./apply.ts";
import * as commands from "./commands.ts";
import { displayTasks, visibleLists } from "./selectors.ts";
import { isUntouchedTutorial, tutorialMutations, tutorialTasks } from "./tutorial.ts";
import { emptyState } from "./types.ts";

describe("tutorialMutations", () => {
  it("creates the tutorial list with the tasks of the device in their order", () => {
    for (const mode of ["touch", "pointer"] as const) {
      const state = tutorialMutations(emptyState, testContext("t"), mode).reduce(
        applyMutation,
        emptyState,
      );
      const [list] = visibleLists(state);

      expect(list?.title).toBe("Getting started");
      expect(displayTasks(state, list?.id ?? ("" as never)).map(({ task }) => task.title)).toEqual(
        tutorialTasks[mode],
      );
    }
  });
});

describe("isUntouchedTutorial", () => {
  it("is true only for the creation of the tutorial and nothing else", () => {
    const context = testContext("t");
    const mutations = tutorialMutations(emptyState, context, "touch");
    const state = mutations.reduce(applyMutation, emptyState);
    const firstTask = mutations[1];
    if (firstTask?.type !== "createTask") throw new Error("Setup failed.");

    expect(isUntouchedTutorial(mutations)).toBe(true);
    expect(isUntouchedTutorial(tutorialMutations(emptyState, context, "pointer"))).toBe(true);
    expect(
      isUntouchedTutorial([...mutations, commands.completeTask(context, firstTask.taskId)]),
    ).toBe(false);
    expect(isUntouchedTutorial(mutations.slice(0, -1))).toBe(false);
    expect(
      isUntouchedTutorial([
        ...mutations,
        commands.createTask(state, context, firstTask.listId, 0, "Milk"),
      ]),
    ).toBe(false);
    expect(isUntouchedTutorial([])).toBe(false);
  });
});
