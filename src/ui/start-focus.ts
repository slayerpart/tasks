import { focusElement } from "./input-modality.ts";

/**
 * Gives a new screen its start focus, without a scroll. After a page load or a touch, it shows
 * no focus ring. After keys, it does.
 */
export function takeStartFocus(element: HTMLElement): void {
  focusElement(element, { preventScroll: true });
}
