import type { IsoTimestamp, ListId, MutationId, OrderKey, TaskId } from "./types.ts";

interface MutationBase {
  readonly mutationId: MutationId;
  /** The time on the device when the user made the change. */
  readonly at: IsoTimestamp;
}

/**
 * A change made by the user. A mutation carries all generated values (IDs, order keys, time),
 * so every device and the server get the same result when they apply it.
 * It carries only the fields that it changes.
 */
export type Mutation = MutationBase &
  (
    | {
        readonly type: "createList";
        readonly listId: ListId;
        readonly title: string;
        readonly order: OrderKey;
      }
    | { readonly type: "renameList"; readonly listId: ListId; readonly title: string }
    | { readonly type: "moveList"; readonly listId: ListId; readonly order: OrderKey }
    | { readonly type: "deleteList"; readonly listId: ListId }
    /** Brings back a deleted list with its tasks. Undo uses it after a delete. */
    | { readonly type: "restoreList"; readonly listId: ListId }
    | {
        readonly type: "createTask";
        readonly taskId: TaskId;
        readonly listId: ListId;
        readonly title: string;
        readonly order: OrderKey;
      }
    | { readonly type: "renameTask"; readonly taskId: TaskId; readonly title: string }
    | {
        readonly type: "completeTask";
        readonly taskId: TaskId;
        /** The completion time. Undo gives the old time, so the task gets its old place back. */
        readonly completedAt?: IsoTimestamp;
        /**
         * The order key. Undo gives the old key, because tasks with one completion time keep
         * their order by it.
         */
        readonly order?: OrderKey;
      }
    | { readonly type: "uncompleteTask"; readonly taskId: TaskId; readonly order: OrderKey }
    | { readonly type: "moveTask"; readonly taskId: TaskId; readonly order: OrderKey }
    | { readonly type: "deleteTask"; readonly taskId: TaskId }
    /** Brings back deleted tasks. Undo uses it after a delete or a clear. */
    | { readonly type: "restoreTasks"; readonly taskIds: readonly TaskId[] }
    | {
        readonly type: "clearCompleted";
        readonly listId: ListId;
        readonly taskIds: readonly TaskId[];
      }
    | {
        readonly type: "completeTasks";
        readonly listId: ListId;
        readonly taskIds: readonly TaskId[];
      }
    /** Undo uses it after a complete of many tasks. Each task gets its old place back. */
    | {
        readonly type: "uncompleteTasks";
        readonly tasks: readonly { readonly taskId: TaskId; readonly order: OrderKey }[];
      }
    /** Chooses the color theme on all devices of the user. */
    | { readonly type: "setTheme"; readonly theme: string }
  );

export type MutationOf<Type extends Mutation["type"]> = Extract<Mutation, { readonly type: Type }>;

/** Returns the IDs of the rows that a mutation reads or writes. */
export function referencedIds(mutation: Mutation): {
  readonly listIds: readonly ListId[];
  readonly taskIds: readonly TaskId[];
} {
  switch (mutation.type) {
    case "createList":
    case "renameList":
    case "moveList":
    case "deleteList":
    case "restoreList":
      return { listIds: [mutation.listId], taskIds: [] };
    case "createTask":
    case "renameTask":
    case "completeTask":
    case "uncompleteTask":
    case "moveTask":
    case "deleteTask":
      return { listIds: [], taskIds: [mutation.taskId] };
    case "clearCompleted":
    case "completeTasks":
    case "restoreTasks":
      return { listIds: [], taskIds: mutation.taskIds };
    case "uncompleteTasks":
      return { listIds: [], taskIds: mutation.tasks.map(({ taskId }) => taskId) };
    // The settings are no row.
    case "setTheme":
      return { listIds: [], taskIds: [] };
  }
}
