'use client';

import { heldPick, NO_PICK, type HeldPick, type PickEvent } from '@repo/core';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

/**
 * The phone's scrub, hold, clear (G3, #284) for a mouse or a finger on the web. A pointer over a part
 * shows it, a click or a drag holds it, and a click on the held part, the middle, off the parts or
 * anywhere else on the page, or Escape, lets it go. `onHold` hears each part a click or drag holds.
 * A new `scope` (the period or month shown) starts with nothing held.
 */
export function useHeldPick<K>({
  scope,
  at,
  onHold,
}: {
  scope: string;
  /** The part under the pointer: null for the middle and off the parts. */
  at: (event: PointerEvent<Element>) => K | null;
  onHold?: (key: K) => void;
}) {
  const [held, setHeld] = useState<{ scope: string; pick: HeldPick<K> }>({ scope, pick: NO_PICK });
  const [hover, setHover] = useState<{ scope: string; key: K | null }>({ scope, key: null });
  const chart = useRef<Element | null>(null);
  const latest = useRef({ held, scope, onHold });
  latest.current.scope = scope;
  latest.current.onHold = onHold;

  const send = useCallback((event: PickEvent<K>) => {
    const now = latest.current;
    const from = now.held.scope === now.scope ? now.held.pick : NO_PICK;
    const pick = heldPick(from, event);
    if (pick === from) return;
    now.held = { scope: now.scope, pick };
    setHeld(now.held);
    if (from.touch && !pick.touch && pick.picked !== null) now.onHold?.(pick.picked);
  }, []);

  const pick = held.scope === scope ? held.pick : NO_PICK;
  const holding = pick.picked !== null;
  useEffect(() => {
    if (!holding) return;
    const away = (event: globalThis.PointerEvent) => {
      if (!(event.target instanceof Node && chart.current?.contains(event.target))) send({ kind: 'clear' });
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') send({ kind: 'clear' });
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [holding, send]);

  const hovered = hover.scope === scope ? hover.key : null;
  return {
    /** What the chart shows: the part under a hovering mouse, else the held one. */
    picked: hovered ?? pick.picked,
    /** Spread on the chart's element. */
    chartProps: {
      ref: (node: Element | null) => {
        chart.current = node;
      },
      onPointerDown: (event: PointerEvent<Element>) => {
        if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId);
        setHover({ scope, key: null });
        send({ kind: 'down', at: at(event) });
      },
      onPointerMove: (event: PointerEvent<Element>) => {
        if (latest.current.held.pick.touch) send({ kind: 'move', at: at(event) });
        else if (event.pointerType === 'mouse') setHover({ scope, key: at(event) });
      },
      onPointerUp: () => send({ kind: 'up' }),
      onPointerCancel: () => send({ kind: 'clear' }),
      onPointerLeave: () => setHover({ scope, key: null }),
    },
  };
}
