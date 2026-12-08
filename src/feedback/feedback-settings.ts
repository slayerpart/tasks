import { safeStorage } from "../ui/safe-storage.ts";
import type { Feedback } from "./feedback.ts";

/** The choices of this device. A phone and a laptop often differ, so they do not sync. */
export interface FeedbackSettings {
  readonly sounds: boolean;
  readonly haptics: boolean;
}

export const defaultFeedbackSettings: FeedbackSettings = { sounds: true, haptics: true };

const storageKey = "tasks-feedback";

/** Reads the choice of the last start. Each part that is missing or not valid is on. */
export function readFeedbackSettings(storage: Pick<Storage, "getItem">): FeedbackSettings {
  let stored: unknown = null;
  try {
    stored = JSON.parse(storage.getItem(storageKey) ?? "null");
  } catch {
    // Storage that is blocked or holds no JSON gives the default.
  }
  if (typeof stored !== "object" || stored === null) return defaultFeedbackSettings;
  const { sounds, haptics } = stored as Record<string, unknown>;
  return {
    sounds: typeof sounds === "boolean" ? sounds : defaultFeedbackSettings.sounds,
    haptics: typeof haptics === "boolean" ? haptics : defaultFeedbackSettings.haptics,
  };
}

export interface FeedbackSettingsStore {
  readonly get: () => FeedbackSettings;
  readonly set: (settings: FeedbackSettings) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

/** Keeps the choice on the device. Other tabs of the app follow a change. */
export function createFeedbackSettingsStore(window: Window): FeedbackSettingsStore {
  const storage = safeStorage(window);
  let current = readFeedbackSettings(storage);
  const listeners = new Set<() => void>();

  function show(next: FeedbackSettings): void {
    if (next.sounds === current.sounds && next.haptics === current.haptics) return;
    current = next;
    for (const listener of listeners) listener();
  }

  window.addEventListener("storage", (event) => {
    if (event.key === storageKey) show(readFeedbackSettings(storage));
  });

  return {
    get: () => current,
    set: (settings) => {
      try {
        storage.setItem(storageKey, JSON.stringify(settings));
      } catch {
        // Without storage, the next start has sounds and haptics on again.
      }
      show(settings);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Feedback that plays a sound or taps only when the choice of the device allows it. */
export function gatedFeedback(feedback: Feedback, settings: () => FeedbackSettings): Feedback {
  return {
    sounds: {
      play: (sound) => {
        if (settings().sounds) feedback.sounds.play(sound);
      },
    },
    haptics: {
      tap: () => {
        if (settings().haptics) feedback.haptics.tap();
      },
    },
  };
}
