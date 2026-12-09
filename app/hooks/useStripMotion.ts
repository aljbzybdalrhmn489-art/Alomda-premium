import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** How long the strip stays still after the shopper touches, drags or clicks it. */
const RESUME_AFTER_MS = 6000;

export interface StripMotion {
  /** Whether there is more to see before / after the visible tiles (arrow states). */
  canPrev: boolean;
  canNext: boolean;
  /** Move one view back / forward, in reading direction (RTL aware). */
  prev: () => void;
  next: () => void;
}

/** `-1` in a right-to-left scroller: "forward" is towards the left there. */
const forwardSign = (el: HTMLElement) => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);

/** One tile and its gap, the distance of an autoplay step. */
function stepOf(el: HTMLElement): number {
  const first = el.firstElementChild as HTMLElement | null;
  const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
  return (first?.offsetWidth ?? el.clientWidth / 3) + gap;
}

/** How far the strip has scrolled from its start, as a positive number in either direction. */
const travelled = (el: HTMLElement) => Math.abs(el.scrollLeft);
const room = (el: HTMLElement) => el.scrollWidth - el.clientWidth;

/**
 * A horizontal strip that moves by itself, one tile at a time, and that the
 * shopper can swipe (touch: native scrolling), drag (mouse) or step with the
 * arrows. Calm by design:
 * - one smooth step every `intervalMs` (0 turns it off), back to the start
 *   at the end; no endless animation frame loop;
 * - still while the pointer is over it, while it holds focus, for a while
 *   after any touch, drag or click, while it is off screen and while the tab
 *   is hidden;
 * - never moves by itself under `prefers-reduced-motion: reduce`.
 */
export function useStripMotion(ref: RefObject<HTMLElement | null>, intervalMs: number): StripMotion {
  const [edges, setEdges] = useState({ canPrev: false, canNext: false });
  const hold = useRef({ hover: false, focus: false, until: 0, visible: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = room(el);
    const at = travelled(el);
    setEdges((e) => {
      const next = { canPrev: at > 2, canNext: max - at > 2 };
      return e.canPrev === next.canPrev && e.canNext === next.canNext ? e : next;
    });
  }, [ref]);

  const move = useCallback(
    (dir: 1 | -1, distance?: number) => {
      const el = ref.current;
      if (!el) return;
      const by = distance ?? Math.max(stepOf(el), el.clientWidth * 0.8);
      el.scrollBy({ left: dir * forwardSign(el) * by, behavior: 'smooth' });
    },
    [ref]
  );

  const pauseFor = useCallback((ms = RESUME_AFTER_MS) => {
    hold.current.until = Date.now() + ms;
  }, []);

  // Edges, hover / focus / touch pauses, mouse dragging.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const drag = { id: -1, x: 0, start: 0, moved: false };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hold.current.hover = true;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hold.current.hover = false;
    };
    const onDown = (e: PointerEvent) => {
      pauseFor();
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.start = el.scrollLeft;
      drag.moved = false;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        el.setPointerCapture(e.pointerId);
        el.classList.add('is-dragging');
      }
      el.scrollLeft = drag.start - dx;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== drag.id) return;
      drag.id = -1;
      el.classList.remove('is-dragging');
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    // A drag must not also open the brand under the pointer.
    const onClick = (e: MouseEvent) => {
      if (!drag.moved) return;
      drag.moved = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onFocusIn = () => (hold.current.focus = true);
    const onFocusOut = () => (hold.current.focus = false);
    const onTouch = () => pauseFor();

    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('click', onClick, true);
    el.addEventListener('focusin', onFocusIn);
    el.addEventListener('focusout', onFocusOut);
    el.addEventListener('touchstart', onTouch, { passive: true });
    el.addEventListener('wheel', onTouch, { passive: true });
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resize?.observe(el);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('focusout', onFocusOut);
      el.removeEventListener('touchstart', onTouch);
      el.removeEventListener('wheel', onTouch);
    };
  }, [ref, measure, pauseFor]);

  // Autoplay: a timer that only runs while the strip is on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || !intervalMs || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      const h = hold.current;
      if (h.hover || h.focus || Date.now() < h.until || document.hidden) return;
      const max = room(el);
      if (max <= 2) return;
      if (max - travelled(el) <= 2) el.scrollTo({ left: 0, behavior: 'smooth' });
      else move(1, stepOf(el));
    };
    const start = () => {
      if (!timer) timer = setInterval(tick, intervalMs);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const seen =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => {
            hold.current.visible = entry.isIntersecting;
            if (entry.isIntersecting) start();
            else stop();
          });
    if (seen) seen.observe(el);
    else start();
    return () => {
      stop();
      seen?.disconnect();
    };
  }, [ref, intervalMs, move]);

  const prev = useCallback(() => {
    pauseFor();
    move(-1);
  }, [move, pauseFor]);
  const next = useCallback(() => {
    pauseFor();
    move(1);
  }, [move, pauseFor]);

  return { ...edges, prev, next };
}
