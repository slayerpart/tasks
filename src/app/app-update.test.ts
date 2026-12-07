import { describe, expect, it, vi } from "vitest";
import { loadNewestVersion, type WorkerContainer } from "./app-update.ts";

/** A service worker container of a browser, with a new version waiting or none. */
function container(options: { waiting: boolean; registered?: boolean }) {
  const messages: unknown[] = [];
  const listeners = new Set<() => void>();
  const waiting = options.waiting
    ? {
        postMessage: (message: unknown) => {
          messages.push(message);
          // The new worker takes over, as a browser does after skipWaiting.
          for (const listener of listeners) listener();
        },
      }
    : null;
  const registration = { waiting, installing: null, update: vi.fn(() => Promise.resolve()) };
  const fake: WorkerContainer = {
    getRegistration: () => Promise.resolve(options.registered === false ? undefined : registration),
    addEventListener: (_type, listener) => {
      listeners.add(listener);
    },
  };
  return { fake, messages, registration };
}

describe("loadNewestVersion", () => {
  it("lets a waiting new version take over, and then reloads", async () => {
    const { fake, messages, registration } = container({ waiting: true });
    const reload = vi.fn();

    await loadNewestVersion(fake, reload);

    expect(registration.update).toHaveBeenCalled();
    expect(messages).toEqual([{ type: "SKIP_WAITING" }]);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads at once without a new version or without a service worker", async () => {
    const none = container({ waiting: false });
    const reload = vi.fn();
    await loadNewestVersion(none.fake, reload);
    expect(none.messages).toEqual([]);
    expect(reload).toHaveBeenCalledTimes(1);

    const unregistered = container({ waiting: false, registered: false });
    await loadNewestVersion(unregistered.fake, reload);
    await loadNewestVersion(undefined, reload);
    expect(reload).toHaveBeenCalledTimes(3);
  });
});
