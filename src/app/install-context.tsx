import { createContext, use, useSyncExternalStore, type ReactNode } from "react";
import type { Install, InstallStore } from "./install.ts";

const InstallContext = createContext<InstallStore | null>(null);

export function InstallProvider({ store, children }: { store: InstallStore; children: ReactNode }) {
  return <InstallContext value={store}>{children}</InstallContext>;
}

export function useInstallStore(): InstallStore {
  const store = use(InstallContext);
  if (store === null) throw new Error("useInstallStore needs an InstallProvider.");
  return store;
}

export function useInstall(): Install {
  const store = useInstallStore();
  return useSyncExternalStore(store.subscribe, store.get);
}
