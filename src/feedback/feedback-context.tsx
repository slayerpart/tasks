import { createContext, use, useSyncExternalStore, type ReactNode } from "react";
import type { Feedback } from "./feedback.ts";
import type { FeedbackSettings, FeedbackSettingsStore } from "./feedback-settings.ts";

const FeedbackContext = createContext<Feedback | null>(null);

export function FeedbackProvider({
  feedback,
  children,
}: {
  feedback: Feedback;
  children: ReactNode;
}) {
  return <FeedbackContext value={feedback}>{children}</FeedbackContext>;
}

export function useFeedback(): Feedback {
  const feedback = use(FeedbackContext);
  if (feedback === null) throw new Error("useFeedback needs a FeedbackProvider.");
  return feedback;
}

const FeedbackSettingsContext = createContext<FeedbackSettingsStore | null>(null);

export function FeedbackSettingsProvider({
  store,
  children,
}: {
  store: FeedbackSettingsStore;
  children: ReactNode;
}) {
  return <FeedbackSettingsContext value={store}>{children}</FeedbackSettingsContext>;
}

export function useFeedbackSettingsStore(): FeedbackSettingsStore {
  const store = use(FeedbackSettingsContext);
  if (store === null) {
    throw new Error("useFeedbackSettingsStore needs a FeedbackSettingsProvider.");
  }
  return store;
}

export function useFeedbackSettings(): FeedbackSettings {
  const store = useFeedbackSettingsStore();
  return useSyncExternalStore(store.subscribe, store.get);
}
