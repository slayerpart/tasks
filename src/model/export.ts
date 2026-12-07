import { completedTasks, openTasks, visibleLists } from "./selectors.ts";
import type { Settings, State } from "./types.ts";

/**
 * A copy of the lists and settings that a person can read, and that a later import can read.
 * A new field does not change the version. Only a change that old readers cannot read does.
 */
export interface ExportedData {
  readonly format: "tasks-export";
  readonly version: 1;
  readonly exportedAt: string;
  readonly lists: readonly {
    readonly title: string;
    readonly tasks: readonly { readonly title: string; readonly completedAt: string | null }[];
  }[];
  readonly settings: Settings;
}

/** The lists in their order, each with its open tasks first and then its completed tasks. */
export function exportData(state: State, exportedAt: Date): ExportedData {
  return {
    format: "tasks-export",
    version: 1,
    exportedAt: exportedAt.toISOString(),
    lists: visibleLists(state).map((list) => ({
      title: list.title,
      tasks: [...openTasks(state, list.id), ...completedTasks(state, list.id)].map((task) => ({
        title: task.title,
        completedAt: task.completedAt,
      })),
    })),
    settings: state.settings,
  };
}
