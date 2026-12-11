import { apple } from "../../ui/shortcuts.ts";

/** A key as the keyboard shows it. `spoken` is for screen readers when a symbol is not clear. */
export interface Key {
  readonly label: string;
  readonly spoken?: string;
}

/** Keys that the user presses together. */
export type Combination = readonly Key[];

export interface ShortcutRow {
  /** Each combination does the action, for example ↑ or ↓. */
  readonly combinations: readonly Combination[];
  readonly action: string;
}

export interface ShortcutGroup {
  readonly title: string;
  readonly rows: readonly ShortcutRow[];
}

const command: Key = apple ? { label: "⌘", spoken: "Command" } : { label: "Ctrl" };
const alt: Key = apple ? { label: "⌥", spoken: "Option" } : { label: "Alt" };
const shift: Key = apple ? { label: "⇧", spoken: "Shift" } : { label: "Shift" };
// The app takes Delete and Backspace. Apple keyboards name Backspace "delete".
const remove: Key = apple ? { label: "⌫", spoken: "Delete" } : { label: "Delete" };
const backspace: Key = apple ? remove : { label: "Backspace" };
const up: Key = { label: "↑", spoken: "Up arrow" };
const down: Key = { label: "↓", spoken: "Down arrow" };
const key = (label: string): Key => ({ label });

/** All keyboard shortcuts of the app, in the words of this keyboard. */
export const shortcutGroups: readonly ShortcutGroup[] = [
  {
    title: "Everywhere",
    rows: [
      { combinations: [[command, key("K")]], action: "Find a list" },
      { combinations: [[key("?")]], action: "Show the keyboard shortcuts" },
    ],
  },
  {
    title: "In a list",
    rows: [
      { combinations: [[key("N")]], action: "Add a task" },
      { combinations: [[up], [down]], action: "Go to the task above or below" },
      { combinations: [[key("X")]], action: "Complete a task, or open it again" },
      {
        combinations: [
          [alt, up],
          [alt, down],
        ],
        action: "Move a task up or down",
      },
      { combinations: [[remove]], action: "Delete a task" },
      { combinations: [[shift, backspace]], action: "Clear the completed tasks" },
      { combinations: [[command, key("Z")]], action: "Undo" },
      { combinations: [[key("Esc")]], action: "Go to your lists" },
    ],
  },
  {
    title: "In your lists",
    rows: [
      { combinations: [[key("N")]], action: "Add a list" },
      { combinations: [[up], [down]], action: "Go to the list above or below" },
      { combinations: [[key("Enter")]], action: "Open a list" },
      {
        combinations: [
          [alt, up],
          [alt, down],
        ],
        action: "Move a list up or down",
      },
      { combinations: [[remove]], action: "Delete a list" },
      { combinations: [[command, key("Z")]], action: "Undo" },
    ],
  },
  {
    title: "While you edit a title",
    rows: [
      {
        combinations: [[key("Enter")]],
        action: "Save the title. After a new row or an open task, a new row opens below.",
      },
      { combinations: [[key("Esc")]], action: "Cancel" },
    ],
  },
];
