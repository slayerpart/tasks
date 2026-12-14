import type { Install, InstallStore } from "../app/install.ts";

/** The same object each time, as React requires from a store. */
const unavailable: Install = { kind: "unavailable" };

/** A browser that cannot install the app, as jsdom. */
export const noInstall: InstallStore = {
  get: () => unavailable,
  subscribe: () => () => undefined,
  prompt: () => Promise.resolve(),
};
