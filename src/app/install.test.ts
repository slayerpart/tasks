import { describe, expect, it, vi } from "vitest";
import { createInstallStore, type InstallTarget } from "./install.ts";

const chromeAgent =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/143.0.0.0 Safari/537.36";
const iPhoneAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Safari/604.1";
const iPadAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.1 Safari/605.1.15";

type Outcome = "accepted" | "dismissed";

function fakeWindow(options: {
  userAgent?: string;
  maxTouchPoints?: number;
  displayStandalone?: boolean;
  standalone?: boolean;
}) {
  const target = new EventTarget();
  const window: InstallTarget = {
    addEventListener: (type, listener) => {
      target.addEventListener(type, listener);
    },
    matchMedia: (query) => ({
      matches: query === "(display-mode: standalone)" && options.displayStandalone === true,
    }),
    navigator: {
      userAgent: options.userAgent ?? chromeAgent,
      maxTouchPoints: options.maxTouchPoints ?? 0,
      ...(options.standalone !== undefined && { standalone: options.standalone }),
    },
  };
  /** Sends an install offer, as Chrome does. The user then chooses `outcome`. */
  const offer = (outcome: Outcome) => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: vi.fn(() => Promise.resolve()),
      userChoice: Promise.resolve({ outcome }),
    });
    target.dispatchEvent(event);
    return event;
  };
  const installed = () => target.dispatchEvent(new Event("appinstalled"));
  return { window, offer, installed };
}

describe("createInstallStore", () => {
  it("offers nothing in a browser that sends no install offer", () => {
    const store = createInstallStore(fakeWindow({}).window);

    expect(store.get()).toEqual({ kind: "unavailable" });
  });

  it("keeps the offer of the browser and shows its dialog on request", async () => {
    const fake = fakeWindow({});
    const store = createInstallStore(fake.window);
    const listener = vi.fn();
    store.subscribe(listener);

    const event = fake.offer("accepted");

    expect(event.defaultPrevented).toBe(true);
    expect(store.get()).toEqual({ kind: "prompt" });
    expect(listener).toHaveBeenCalledOnce();
    await store.prompt();
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(store.get()).toEqual({ kind: "installed" });
  });

  it("tells that the user closed the dialog, and shows it only one time for each offer", async () => {
    const fake = fakeWindow({});
    const store = createInstallStore(fake.window);
    const event = fake.offer("dismissed");

    await store.prompt();
    await store.prompt();

    expect(event.prompt).toHaveBeenCalledOnce();
    expect(store.get()).toEqual({ kind: "dismissed" });
  });

  it("offers the install again after a new offer of the browser", async () => {
    const fake = fakeWindow({});
    const store = createInstallStore(fake.window);
    fake.offer("dismissed");
    await store.prompt();

    fake.offer("accepted");

    expect(store.get()).toEqual({ kind: "prompt" });
  });

  it("tells that the app is installed, also after an install from the browser menu", () => {
    const fake = fakeWindow({});
    const store = createInstallStore(fake.window);
    fake.offer("accepted");

    fake.installed();

    expect(store.get()).toEqual({ kind: "installed" });
  });

  it("gives the Home Screen steps on an iPhone and an iPad, but not on a Mac", () => {
    const iPhone = createInstallStore(
      fakeWindow({ userAgent: iPhoneAgent, maxTouchPoints: 5 }).window,
    );
    const iPad = createInstallStore(fakeWindow({ userAgent: iPadAgent, maxTouchPoints: 5 }).window);
    const mac = createInstallStore(fakeWindow({ userAgent: iPadAgent }).window);

    expect(iPhone.get()).toEqual({ kind: "homeScreen" });
    expect(iPad.get()).toEqual({ kind: "homeScreen" });
    expect(mac.get()).toEqual({ kind: "unavailable" });
  });

  it("offers nothing in the installed app", () => {
    const fromHomeScreen = createInstallStore(
      fakeWindow({ userAgent: iPhoneAgent, maxTouchPoints: 5, standalone: true }).window,
    );
    const fake = fakeWindow({ displayStandalone: true });
    const inAppWindow = createInstallStore(fake.window);

    fake.offer("accepted");

    expect(fromHomeScreen.get()).toEqual({ kind: "unavailable" });
    expect(inAppWindow.get()).toEqual({ kind: "unavailable" });
  });
});
