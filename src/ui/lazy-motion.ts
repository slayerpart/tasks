import type {
  animate as Animate,
  FeatureBundle,
  MotionValue,
  ValueAnimationTransition,
} from "motion/react";

/** Motion's animation code, once its file has loaded. */
let loadedAnimate: typeof Animate | null = null;
let loading: Promise<FeatureBundle> | null = null;

/**
 * Loads Motion's animation and layout code, in a file of its own. The first screen does not
 * wait for it: it shows at once, without animation, so the app paints sooner.
 */
export function loadMotionFeatures(): Promise<FeatureBundle> {
  loading ??= import("./motion-features.ts").then((module) => {
    loadedAnimate = module.animate;
    return module.default;
  });
  return loading;
}

/**
 * Animates a number or a motion value to `to`. Before Motion's animation code has loaded, the
 * value goes to `to` at once: an immediate answer is better than a late animation.
 */
export function animateValue(
  value: MotionValue<number> | number,
  to: number,
  transition: ValueAnimationTransition<number>,
): Promise<void> {
  if (loadedAnimate === null) {
    if (typeof value !== "number") value.jump(to);
    transition.onUpdate?.(to);
    transition.onComplete?.();
    return Promise.resolve();
  }
  return typeof value === "number"
    ? loadedAnimate(value, to, transition).then(() => undefined)
    : loadedAnimate(value, to, transition).then(() => undefined);
}
