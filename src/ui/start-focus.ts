/** False until a screen has taken the focus after this page load. */
let focusedAfterLoad = false;

/**
 * Gives a new screen its start focus, without a scroll. After a page load, the user did not
 * move the focus, so it shows no focus ring. A key press shows the ring again. Later, the
 * browser decides, as for each other focus.
 */
export function takeStartFocus(element: HTMLElement): void {
  element.focus(
    focusedAfterLoad ? { preventScroll: true } : { preventScroll: true, focusVisible: false },
  );
  focusedAfterLoad = true;
}
