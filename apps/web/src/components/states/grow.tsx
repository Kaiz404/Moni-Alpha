'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/dom';

const GROW_MS = 240;
const GROW_EASE = 'cubic-bezier(0.2, 0, 0, 1)';

/**
 * A slot whose content comes and goes or changes height after the page has drawn, such as a card that
 * only some data brings. A change of height after the first paint is animated, so what sits below slides
 * rather than jumps; content arriving in an empty slot also fades in, and the parent's gap opens with it.
 * An empty slot takes no room (no gap either). Under Reduce motion every change is instant. `appear` grows
 * the first content in too, for a slot that mounts with the data that replaced a page's loading blocks.
 */
export function Grow({ children, only, className, appear = false }: { children: ReactNode; only?: string; className?: string; appear?: boolean }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    let last = appear ? 0 : content.offsetHeight;
    let running: Animation | null = null;
    const observer = new ResizeObserver(() => {
      const next = content.offsetHeight;
      if (next === last) return;
      const from = running ? box.getBoundingClientRect().height : last;
      const arriving = last === 0;
      last = next;
      running?.cancel();
      running = null;
      if (prefersReducedMotion() || next === 0) return;
      const gap = parseFloat(getComputedStyle(box.parentElement ?? box).rowGap) || 0;
      box.style.overflow = 'clip';
      running = box.animate(
        [
          { height: `${from}px`, ...(arriving ? { opacity: 0, marginBottom: `${-gap}px` } : {}) },
          { height: `${next}px`, ...(arriving ? { opacity: 1, marginBottom: '0px' } : {}) },
        ],
        { duration: GROW_MS, easing: GROW_EASE },
      );
      const done = running;
      done.onfinish = done.oncancel = () => {
        if (running === done) running = null;
        if (!running) box.style.overflow = '';
      };
    });
    observer.observe(content);
    return () => observer.disconnect();
    // `appear` counts only for the first content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={outer} className={className ? `grow-slot ${className}` : 'grow-slot'} data-only={only}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

/** Whether the screen first drew with its data still loading, so what the data brings should grow in. */
export function useLateArrival(loaded: boolean): boolean {
  const [late] = useState(!loaded);
  return late;
}
