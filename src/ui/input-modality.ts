/** How the user moved the focus last: with keys, or with a touch, a pen or a mouse. */
type Modality = "keyboard" | "pointer";

/** No input yet, as after a page load: a focus then shows no ring. */
let last: Modality = "pointer";

/** True for an element that takes text, where keys type and do not move around. */
function takesText(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !["checkbox", "radio"].includes(target.type);
}

/**
 * Follows the input of the user. Typing in a text field does not count as moving with keys:
 * on a phone, the on-screen keyboard sends keys, but the user still works with touch.
 */
export function trackInputModality(document: Document): void {
  document.addEventListener(
    "pointerdown",
    () => {
      last = "pointer";
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (takesText(event.target) && event.key !== "Tab" && event.key !== "Escape") return;
      last = "keyboard";
    },
    true,
  );
}

/**
 * Moves the focus. It shows the focus ring only when the user works with keys. After a touch,
 * a ring would stay on a control that the user never chose. A key shows the ring again.
 */
export function focusElement(
  element: HTMLElement | null | undefined,
  options: { preventScroll?: boolean } = {},
): void {
  element?.focus({ ...options, focusVisible: last === "keyboard" });
}
