import { describe, expect, it } from "vitest";
import { createRecordingFeedback } from "../test/recording-feedback.ts";
import {
  createFeedbackSettingsStore,
  gatedFeedback,
  readFeedbackSettings,
  type FeedbackSettings,
} from "./feedback-settings.ts";

describe("readFeedbackSettings", () => {
  it("reads the stored choice, and gives on for each part that is missing or not valid", () => {
    const read = (value: string | null) => readFeedbackSettings({ getItem: () => value });

    expect(read('{"sounds":false,"haptics":true}')).toEqual({ sounds: false, haptics: true });
    expect(read(null)).toEqual({ sounds: true, haptics: true });
    expect(read("not json")).toEqual({ sounds: true, haptics: true });
    expect(read('{"sounds":"no"}')).toEqual({ sounds: true, haptics: true });
  });
});

describe("gatedFeedback", () => {
  it("plays a sound and taps only when the device allows each", () => {
    const { feedback, events } = createRecordingFeedback();
    let settings: FeedbackSettings = { sounds: false, haptics: true };
    const gated = gatedFeedback(feedback, () => settings);

    gated.sounds.play("complete");
    gated.haptics.tap();
    settings = { sounds: true, haptics: false };
    gated.sounds.play("add");
    gated.haptics.tap();

    expect(events).toEqual([{ kind: "tap" }, { kind: "sound", sound: "add" }]);
  });
});

describe("createFeedbackSettingsStore", () => {
  it("keeps a change for the next start", () => {
    localStorage.clear();
    const store = createFeedbackSettingsStore(window);

    store.set({ sounds: false, haptics: true });

    expect(createFeedbackSettingsStore(window).get()).toEqual({ sounds: false, haptics: true });
    localStorage.clear();
  });
});
