import { useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useFeedback } from "../../feedback/feedback-context.tsx";
import { animateValue } from "../../ui/lazy-motion.ts";
import { rowSpring } from "../../ui/motion.ts";
import { autoScrollDistance, reorderSlot } from "./reorder.ts";
import { useClickGuard } from "./use-click-guard.ts";
import type { PointerStart } from "./use-long-press.ts";

export interface ReorderDrag<Id extends string> {
  readonly id: Id;
  /** The index where the drag started. */
  readonly from: number;
  /** The index where the row would land now. */
  readonly to: number;
}

interface Reorder<Id extends string> {
  readonly drag: ReorderDrag<Id> | null;
  /**
   * The row that glides from the place of the release into its slot. It still follows
   * `dragY`, which springs to 0.
   */
  readonly settling: Id | null;
  /** The offset of the dragged row from its current slot. */
  readonly dragY: MotionValue<number>;
  readonly start: (id: Id, from: number, pointer: PointerStart) => void;
  /** Stops the click that a browser can send when the pointer goes up after a drag. */
  readonly onClickCapture: (event: MouseEvent) => void;
  /** Call on each pointer down, so the guard never stops the click of a new press. */
  readonly onPointerDown: () => void;
}

/**
 * Moves a row with a pointer, among the first `count` rows of the list. Rows have a
 * `data-row-id`. The row follows the pointer, and the other rows make room while it moves.
 * The page scrolls when the pointer is near an edge.
 */
export function useReorder<Id extends string>(
  listRef: RefObject<HTMLElement | null>,
  count: number,
  onDrop: (id: Id, to: number) => void,
): Reorder<Id> {
  const [drag, setDrag] = useState<ReorderDrag<Id> | null>(null);
  const [settling, setSettling] = useState<Id | null>(null);
  const dragY = useMotionValue(0);
  const reducedMotion = useReducedMotion();
  const { sounds, haptics } = useFeedback();
  const clickGuard = useClickGuard();
  const stop = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );

  function start(id: Id, from: number, pointer: PointerStart): void {
    stop.current?.();
    // The heights before the drag. Rows with long titles are taller.
    const heights = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-row-id]") ?? [])]
      .slice(0, count)
      .map((row) => row.offsetHeight);
    const startPageY = pointer.clientY + window.scrollY;
    let clientY = pointer.clientY;
    let to = from;
    let frame = 0;
    let lastFrameTime: number | null = null;
    /** The part of a px that the last frames did not scroll yet. */
    let scrollCarry = 0;

    function update(): void {
      const offset = clientY + window.scrollY - startPageY;
      const { to: next, shift } = reorderSlot(heights, from, offset);
      dragY.set(offset - shift);
      if (next !== to) {
        to = next;
        flushSync(() => {
          setDrag({ id, from, to });
        });
      }
    }

    function scrollNearEdges(time: number): void {
      const elapsed = lastFrameTime === null ? 0 : time - lastFrameTime;
      lastFrameTime = time;
      scrollCarry += autoScrollDistance(clientY, window.innerHeight, elapsed);
      const distance = Math.trunc(scrollCarry);
      if (distance !== 0) {
        scrollCarry -= distance;
        window.scrollBy(0, distance);
        update();
      }
      frame = requestAnimationFrame(scrollNearEdges);
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerId !== pointer.pointerId) return;
      clientY = event.clientY;
      update();
    };
    const onEnd = (event: PointerEvent) => {
      if (event.pointerId !== pointer.pointerId) return;
      finish();
      clickGuard.arm();
      // The row lands in its slot, and its offset from the slot springs to 0 from where the
      // pointer let it go. The preview of the drag was already the new order.
      flushSync(() => {
        if (to !== from) onDrop(id, to);
        setDrag(null);
        setSettling(reducedMotion === true ? null : id);
      });
      sounds.play("drop");
      haptics.tap();
      if (reducedMotion === true) {
        dragY.jump(0);
      } else {
        // `dragY` jumps by a row each time the row passes a slot. Motion would read the jumps as
        // speed, and the spring would first throw the row the wrong way. So it starts at rest.
        dragY.jump(dragY.get());
        void animateValue(dragY, 0, rowSpring).then(() => {
          setSettling((current) => (current === id ? null : current));
        });
      }
    };
    // The page must not scroll under the finger, and a long press must not open a menu.
    const preventDefault = (event: Event) => {
      if (event.cancelable) event.preventDefault();
    };

    function finish(): void {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      document.removeEventListener("touchmove", preventDefault);
      document.removeEventListener("contextmenu", preventDefault);
      stop.current = null;
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    document.addEventListener("touchmove", preventDefault, { passive: false });
    document.addEventListener("contextmenu", preventDefault);
    stop.current = finish;
    frame = requestAnimationFrame(scrollNearEdges);

    clickGuard.reset();
    dragY.stop();
    dragY.jump(0);
    flushSync(() => {
      // A row that still glides lands in its slot at once.
      setSettling(null);
      setDrag({ id, from, to });
    });
    sounds.play("pickUp");
    haptics.tap();
  }

  return {
    drag,
    settling,
    dragY,
    start,
    onClickCapture: clickGuard.onClickCapture,
    onPointerDown: clickGuard.reset,
  };
}
