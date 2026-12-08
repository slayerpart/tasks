/** The box of the text in an element, without its padding. */
function textBox(element: HTMLElement): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

/** The font of a title. The copy of a title changes from the font of one title to the other. */
function fontOf(style: CSSStyleDeclaration) {
  return {
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    letterSpacing: style.letterSpacing,
  };
}

/**
 * Moves a copy of a title from `source` to `target`, so the title of a list stays on the screen
 * while it turns from a row title into the screen title, or back. The copy changes its place,
 * its font size, its weight, its letter spacing and its color. It does not scale, so its last
 * frame is the same as the title where it lands, and its text stays sharp. The real titles are
 * transparent during the flight. The copy is only decoration: assistive technology and the
 * pointer do not see it.
 * Returns a function that ends the flight at once.
 */
export function flyTitle(source: HTMLElement, target: HTMLElement, durationMs: number): () => void {
  const from = textBox(source);
  const to = textBox(target);
  const sourceStyle = getComputedStyle(source);
  const targetStyle = getComputedStyle(target);
  const fromFont = fontOf(sourceStyle);
  const toFont = fontOf(targetStyle);

  const copy = document.createElement("span");
  copy.textContent = source.textContent;
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    zIndex: "2",
    margin: "0",
    padding: "0",
    whiteSpace: "nowrap",
    pointerEvents: "none",
    fontFamily: sourceStyle.fontFamily,
    lineHeight: "normal",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(copy);
  // The copy has its own line height, so its text box can start a little lower or higher. The
  // difference changes with the font size, so the copy measures it for both fonts.
  const offset = (font: ReturnType<typeof fontOf>) => {
    Object.assign(copy.style, font);
    return textBox(copy);
  };
  const ownTo = offset(toFont);
  const ownFrom = offset(fromFont);
  const place = (box: DOMRect, own: DOMRect) =>
    `translate(${String(box.left - own.left)}px, ${String(box.top - own.top)}px)`;

  const targetOpacity = target.style.opacity;
  source.style.opacity = "0";
  target.style.opacity = "0";

  const flight = copy.animate(
    [
      { transform: place(from, ownFrom), color: sourceStyle.color, ...fromFont },
      { transform: place(to, ownTo), color: targetStyle.color, ...toFont },
    ],
    // Fast at the start, so the title leaves its old place at once.
    { duration: durationMs, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)", fill: "both" },
  );

  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    flight.cancel();
    copy.remove();
    target.style.opacity = targetOpacity;
  };
  flight.addEventListener("finish", land);
  return land;
}
