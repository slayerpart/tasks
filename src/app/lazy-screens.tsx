import { use, type ComponentProps } from "react";
import type { ShortcutsDialog as LoadedShortcutsDialog } from "../features/shortcuts/ShortcutsDialog.tsx";
import type { ListSwitcher as LoadedListSwitcher } from "../features/switcher/ListSwitcher.tsx";
import { preload } from "../ui/preload.ts";

// Screens that few starts need load in files of their own, so the first screen paints sooner.
const loadSettings = preload(() => import("../features/settings/SettingsScreen.tsx"));
const loadSwitcher = preload(() => import("../features/switcher/ListSwitcher.tsx"));
const loadShortcuts = preload(() => import("../features/shortcuts/ShortcutsDialog.tsx"));

/** Loads the screens of this file. The app calls it after its first paint, so they are ready. */
export function loadLazyScreens(): Promise<unknown> {
  return Promise.all([loadSettings(), loadSwitcher(), loadShortcuts()]);
}

export function SettingsScreen() {
  const { SettingsScreen: Loaded } = use(loadSettings());
  return <Loaded />;
}

export function ListSwitcher(props: ComponentProps<typeof LoadedListSwitcher>) {
  const { ListSwitcher: Loaded } = use(loadSwitcher());
  return <Loaded {...props} />;
}

export function ShortcutsDialog(props: ComponentProps<typeof LoadedShortcutsDialog>) {
  const { ShortcutsDialog: Loaded } = use(loadShortcuts());
  return <Loaded {...props} />;
}
