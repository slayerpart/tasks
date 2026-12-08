import { afterEach, describe, expect, it, vi } from "vitest";
import { focusElement, trackInputModality } from "./input-modality.ts";

describe("focusElement", () => {
  trackInputModality(document);
  afterEach(() => {
    document.body.replaceChildren();
  });

  function focusOptions(): unknown {
    const button = document.createElement("button");
    document.body.append(button);
    const focus = vi.spyOn(button, "focus");
    focusElement(button, { preventScroll: true });
    return focus.mock.calls[0]?.[0];
  }

  it("shows the ring after keys, and not after a touch or a click", () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(focusOptions()).toEqual({ preventScroll: true, focusVisible: true });

    document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" }));
    expect(focusOptions()).toEqual({ preventScroll: true, focusVisible: false });
  });

  it("does not count typing in a text field as moving with keys", () => {
    document.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" }));
    const field = document.createElement("input");
    document.body.append(field);

    field.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(focusOptions()).toMatchObject({ focusVisible: false });

    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(focusOptions()).toMatchObject({ focusVisible: true });
  });
});
