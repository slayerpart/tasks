/** The `beforeinstallprompt` event of Chromium browsers. The DOM types of TypeScript do not have it. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

function isInstallPrompt(event: Event): event is InstallPromptEvent {
  return "prompt" in event && "userChoice" in event;
}

/** How the user can install the app on this device now. */
export type Install =
  /** The app runs as an installed app, or the browser cannot install it. */
  | { readonly kind: "unavailable" }
  /** The browser can show its own install dialog. */
  | { readonly kind: "prompt" }
  /** iOS and iPadOS: the user adds the app to the Home Screen from the Share menu. */
  | { readonly kind: "homeScreen" }
  /** The user closed the install dialog of the browser without an install. */
  | { readonly kind: "dismissed" }
  /** The user installed the app from this page. */
  | { readonly kind: "installed" };

export interface InstallStore {
  readonly get: () => Install;
  readonly subscribe: (listener: () => void) => () => void;
  /** Shows the install dialog of the browser, and resolves when the user has chosen. */
  readonly prompt: () => Promise<void>;
}

/** The parts of `window` that the install needs. */
export interface InstallTarget {
  addEventListener(
    type: "beforeinstallprompt" | "appinstalled",
    listener: (event: Event) => void,
  ): void;
  matchMedia(query: string): { readonly matches: boolean };
  readonly navigator: Pick<Navigator, "userAgent" | "maxTouchPoints"> & {
    /** True in an app from the Home Screen of iOS. Only iOS and iPadOS have it. */
    readonly standalone?: boolean;
  };
}

/** True on an iPhone or an iPad. An iPad tells that it is a Mac, but a Mac has no touch screen. */
function isAppleTouchDevice(navigator: InstallTarget["navigator"]): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return (
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1)
  );
}

/**
 * Keeps the install offer of the browser. The browser sends it one time, soon after the start,
 * so this must listen before the settings load.
 */
export function createInstallStore(target: InstallTarget): InstallStore {
  const runsAsApp =
    target.matchMedia("(display-mode: standalone)").matches || target.navigator.standalone === true;
  let state: Install = {
    kind: !runsAsApp && isAppleTouchDevice(target.navigator) ? "homeScreen" : "unavailable",
  };
  let offer: InstallPromptEvent | null = null;
  /** Counts the offers, so a choice does not hide a newer offer. */
  let offers = 0;
  const listeners = new Set<() => void>();
  const set = (next: Install) => {
    state = next;
    for (const listener of listeners) listener();
  };

  if (!runsAsApp) {
    target.addEventListener("beforeinstallprompt", (event) => {
      if (!isInstallPrompt(event)) return;
      // Without this, the browser can show its own banner. The settings offer the install.
      event.preventDefault();
      offer = event;
      offers += 1;
      set({ kind: "prompt" });
    });
    target.addEventListener("appinstalled", () => {
      offer = null;
      set({ kind: "installed" });
    });
  }

  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    prompt: async () => {
      // The browser lets a page show its dialog only one time for each offer.
      const shown = offer;
      if (shown === null) return;
      offer = null;
      const count = offers;
      await shown.prompt();
      const { outcome } = await shown.userChoice;
      // `appinstalled` can come first. A new offer can come before the choice.
      if (state.kind === "prompt" && offers === count) {
        set({ kind: outcome === "accepted" ? "installed" : "dismissed" });
      }
    },
  };
}
