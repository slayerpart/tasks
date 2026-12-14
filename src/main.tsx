import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { createInstallStore } from "./app/install.ts";
import { InstallProvider } from "./app/install-context.tsx";
import { forgetRoute, openList, parseRoute, startRouting } from "./app/router.ts";
import { openAppStore } from "./app/store.ts";
import { browserCommandContext } from "./model/commands.ts";
import { isUntouchedTutorial, tutorialMutations } from "./model/tutorial.ts";
import { StoreProvider } from "./app/store-context.tsx";
import { FeedbackProvider, FeedbackSettingsProvider } from "./feedback/feedback-context.tsx";
import { createFeedbackSettingsStore, gatedFeedback } from "./feedback/feedback-settings.ts";
import type { Feedback } from "./feedback/feedback.ts";
import { createBrowserHaptics } from "./feedback/haptics.ts";
import { createWebAudioSounds } from "./feedback/sounds.ts";
import { openLocalStore } from "./storage/local-store.ts";
import { createAccount } from "./sync/account.ts";
import { createAccountTransport, createHttpTransport } from "./sync/http.ts";
import { SyncProvider } from "./sync/sync-context.tsx";
import { createSyncEngine } from "./sync/sync-engine.ts";
import { createAppearanceStore, themeOrDefault } from "./theme/appearance.ts";
import { AppearanceProvider } from "./theme/appearance-context.tsx";
import { trackInputModality } from "./ui/input-modality.ts";
import { guardAgainstTextSelection } from "./ui/selection-guard.ts";
import { currentInputMode } from "./ui/use-input-mode.ts";
import { registerSW } from "virtual:pwa-register";
import "./styles/global.css";

const databaseName = "tasks";

/** Tells the other tabs of the app that the data of the device is gone. */
const deviceChannel = new BroadcastChannel("tasks-device");

async function main(): Promise<void> {
  const container = document.getElementById("root");
  if (container === null) {
    throw new Error("The #root element is missing from index.html.");
  }
  // Before the first render, so the page never shows another theme first.
  const appearance = createAppearanceStore(window, document.documentElement);
  guardAgainstTextSelection(document);
  // Focus rings show after keys, and not after a touch or a click.
  trackInputModality(document);
  // iOS shows `:active` styles only when the page listens for touches. It does nothing more.
  document.addEventListener("touchstart", () => undefined, { passive: true });
  // The app starts without a network. A new version waits for the next start.
  registerSW({ immediate: true });
  // Before the first await, so the install offer of the browser cannot come first.
  const install = createInstallStore(window);
  startRouting();

  // A new device starts with the tutorial, in the words of its input.
  const store = await openAppStore(
    await openLocalStore(databaseName),
    browserCommandContext,
    (state, context) => tutorialMutations(state, context, currentInputMode()),
  );
  // A new device opens its first list, the tutorial, so the user learns on it at once. A link
  // to another screen still opens that screen.
  if (store.firstList !== null && parseRoute(window.location.pathname)?.screen === "lists") {
    openList(store.firstList);
  }
  // The theme of the account wins over the copy of the last start, also after a sync.
  const showTheme = () => {
    const theme = themeOrDefault(store.getSnapshot().state.settings.theme);
    if (theme !== appearance.get().theme) appearance.set({ ...appearance.get(), theme });
  };
  showTheme();
  store.subscribe(showTheme);
  const engine = createSyncEngine({
    store,
    transport: createHttpTransport(),
    isUntouchedFirstStart: isUntouchedTutorial,
  });
  engine.start();
  // Another tab deleted the data. This tab must not show it, or write to the new device data.
  deviceChannel.addEventListener("message", () => {
    store.freeze();
    window.location.reload();
  });
  const account = createAccount({
    transport: createAccountTransport(),
    store,
    engine,
    restart: () => {
      forgetRoute();
      deviceChannel.postMessage("wiped");
      window.location.reload();
    },
    navigate: (url) => {
      window.location.assign(url);
    },
  });
  const feedbackSettings = createFeedbackSettingsStore(window);
  const feedback = gatedFeedback(
    { sounds: createWebAudioSounds(), haptics: createBrowserHaptics() } satisfies Feedback,
    feedbackSettings.get,
  );
  createRoot(container).render(
    <StrictMode>
      <StoreProvider store={store}>
        <FeedbackProvider feedback={feedback}>
          <SyncProvider engine={engine} account={account}>
            <AppearanceProvider store={appearance}>
              <FeedbackSettingsProvider store={feedbackSettings}>
                <InstallProvider store={install}>
                  <App />
                </InstallProvider>
              </FeedbackSettingsProvider>
            </AppearanceProvider>
          </SyncProvider>
        </FeedbackProvider>
      </StoreProvider>
    </StrictMode>,
  );
}

void main();
