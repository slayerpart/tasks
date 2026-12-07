declare const brand: unique symbol;
export type Brand<T, Name extends string> = T & { readonly [brand]: Name };

export type ListId = Brand<string, "ListId">;
export type TaskId = Brand<string, "TaskId">;
export type MutationId = Brand<string, "MutationId">;

/** A fractional index key. Keys sort by code unit, never by locale. */
export type OrderKey = Brand<string, "OrderKey">;

/** An ISO 8601 timestamp in UTC. */
export type IsoTimestamp = string;

export interface TaskList {
  readonly id: ListId;
  readonly title: string;
  readonly order: OrderKey;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
  readonly deletedAt: IsoTimestamp | null;
}

export interface Task {
  readonly id: TaskId;
  readonly listId: ListId;
  readonly title: string;
  readonly order: OrderKey;
  readonly completedAt: IsoTimestamp | null;
  readonly createdAt: IsoTimestamp;
  readonly updatedAt: IsoTimestamp;
  readonly deletedAt: IsoTimestamp | null;
}

/** The settings of the user that sync to all devices. */
export interface Settings {
  /**
   * The ID of the color theme, or null for the default. A device shows the default for an ID
   * that it does not know, for example a theme of a newer version of the app.
   */
  readonly theme: string | null;
}

export interface State {
  readonly lists: ReadonlyMap<ListId, TaskList>;
  readonly tasks: ReadonlyMap<TaskId, Task>;
  readonly settings: Settings;
}

export const emptySettings: Settings = { theme: null };

export const emptyState: State = { lists: new Map(), tasks: new Map(), settings: emptySettings };
