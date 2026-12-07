import { createContext, use, useSyncExternalStore, type ReactNode } from "react";
import type { Appearance, AppearanceStore } from "./appearance.ts";

const AppearanceContext = createContext<AppearanceStore | null>(null);

export function AppearanceProvider({
  store,
  children,
}: {
  store: AppearanceStore;
  children: ReactNode;
}) {
  return <AppearanceContext value={store}>{children}</AppearanceContext>;
}

export function useAppearanceStore(): AppearanceStore {
  const store = use(AppearanceContext);
  if (store === null) throw new Error("useAppearanceStore needs an AppearanceProvider.");
  return store;
}

export function useAppearance(): Appearance {
  const store = useAppearanceStore();
  return useSyncExternalStore(store.subscribe, store.get);
}
