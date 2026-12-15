import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';

import { chartStep } from '@/lib/haptics';
import { heldPick, NO_PICK, type HeldPick, type PickEvent } from '@repo/core';

const HOLD_MS = 200;
/** A finger this far up or down is scrolling the page. */
const SCROLL_PX = 12;

type PickBlurScope = {
  /** The chart's own touch, so the page's touch that follows it keeps the pick. */
  touchedChart: () => void;
  /** Adds a chart's way to drop its pick; returns its removal. */
  watch: (clear: (quiet: boolean) => void) => () => void;
};

/** The page round a chart, which drops the chart's pick when the user turns to anything else. */
export const PickBlur = createContext<PickBlurScope | null>(null);

/**
 * A held pick lasts while the chart has the user's attention. Spread `pageProps` on the page's scroll
 * view and provide `scope` round it: a touch anywhere else on the page or a scroll puts every chart
 * inside back to its total with a soft tick, and leaving the screen does so quietly.
 */
export function usePickBlur() {
  const clears = useRef(new Set<(quiet: boolean) => void>());
  const onChart = useRef(false);
  const blur = useCallback((quiet: boolean) => {
    for (const clear of clears.current) clear(quiet);
  }, []);
  useFocusEffect(useCallback(() => () => blur(true), [blur]));
  const scope = useMemo<PickBlurScope>(
    () => ({
      touchedChart: () => {
        onChart.current = true;
      },
      watch: (clear) => {
        clears.current.add(clear);
        return () => {
          clears.current.delete(clear);
        };
      },
    }),
    [],
  );
  const pageProps = useMemo(
    () => ({
      onTouchStart: () => {
        if (onChart.current) onChart.current = false;
        else blur(false);
      },
      onScrollBeginDrag: () => blur(false),
    }),
    [blur],
  );
  return { scope, pageProps };
}

/**
 * Scrub, hold, clear (G3, #284), for Home's rings and the Budget ring. Landing on a part picks it,
 * a sideways drag or a 200 ms hold then any direction slides the pick between parts with a tick each,
 * and lifting keeps it. A tap on the picked part, the middle or off the parts clears it with a soft
 * tick, as does the page round it (`PickBlur`); a new `scope` starts with nothing picked. A vertical
 * swipe hands the page its scroll.
 */
export function useHeldPick<K extends string | number>({
  testID,
  scope,
  at,
}: {
  /** The gestures are `<testID>.drag` and `<testID>.hold`. */
  testID: string;
  /** The period or month shown; a pick lasts until it changes. */
  scope: string;
  /** The part under a point in the chart's box: null for the middle and off the parts. */
  at: (x: number, y: number) => K | null;
}) {
  const [held, setHeld] = useState<{ scope: string; pick: HeldPick<K> }>({ scope, pick: NO_PICK });
  const latest = useRef({ held, scope, at });
  latest.current.scope = scope;
  latest.current.at = at;

  const send = useCallback((event: PickEvent<K>, quiet = false) => {
    const now = latest.current;
    const from = now.held.scope === now.scope ? now.held.pick : NO_PICK;
    const pick = heldPick(from, event);
    if (pick === from) return;
    if (!quiet && pick.picked !== from.picked) chartStep(pick.picked === null);
    now.held = { scope: now.scope, pick };
    setHeld(now.held);
  }, []);

  const blurScope = useContext(PickBlur);
  useEffect(() => blurScope?.watch((quiet) => send({ kind: 'clear' }, quiet)), [blurScope, send]);

  const gesture = useMemo(() => {
    const point = (event: { x: number; y: number }) => latest.current.at(event.x, event.y);
    const down = (event: { x: number; y: number }) => send({ kind: 'down', at: point(event) });
    const slide = (event: { x: number; y: number }) => send({ kind: 'move', at: point(event) });
    const up = () => send({ kind: 'up' });
    const drag = Gesture.Pan()
      .withTestId(`${testID}.drag`)
      .runOnJS(true)
      .activeOffsetX([-6, 6])
      .failOffsetY([-SCROLL_PX, SCROLL_PX])
      .onBegin(down)
      .onStart(slide)
      .onUpdate(slide)
      .onFinalize(up);
    const hold = Gesture.Pan()
      .withTestId(`${testID}.hold`)
      .runOnJS(true)
      .activateAfterLongPress(HOLD_MS)
      .onBegin(down)
      .onStart(slide)
      .onUpdate(slide)
      .onFinalize(up);
    return Gesture.Race(hold, drag);
  }, [testID, send]);

  const picked = held.scope === scope ? held.pick.picked : null;
  return {
    picked,
    gesture,
    /** A screen reader's activate on a part: a tap on it. */
    toggle: (key: K) => {
      send({ kind: 'down', at: key });
      send({ kind: 'up' });
    },
    /** A screen reader's activate on the middle. */
    clear: () => send({ kind: 'clear' }),
    /** Spread on the chart's outer view, so the page round it keeps the pick. */
    onTouchStart: blurScope?.touchedChart,
  };
}
