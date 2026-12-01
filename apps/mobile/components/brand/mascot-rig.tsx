import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet } from 'react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  measure,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import {
  GAZE,
  gazeOffset,
  idleFor,
  reducedMove,
  tapMove,
  type Every,
  type MascotMove,
} from '@/components/brand/mascot-behaviour';
import type { MascotMood } from '@/components/brand/mascot-art.generated';
import { BASE, catRig, EAR_PIVOT, type CatRig } from '@repo/brand';
import { springs } from '@repo/design';

/** A point in page coordinates, as a gesture's absoluteX and absoluteY give it. */
export type GazePoint = { readonly x: number; readonly y: number };

type Point = readonly [number, number];

/** Every layer draws the 240 grid through the standard crop; the camera moves to the tall one. */
const FRAME = [24, 19, 192, 192] as const;
const HOP = 16;
const TOSS = 70;
const BREATH = 0.025;

type MascotRigProps = {
  mood: MascotMood;
  size: number;
  ground: 'none' | 'dark';
  alive: boolean;
  act?: MascotMove;
  actId?: number | string;
  interactive: boolean;
  gaze?: SharedValue<GazePoint | null>;
  testID?: string;
};

const between = ([low, high]: Every) =>
  low + Math.random() * (high - low);

/** The untiled cat in layers from `catRig`, each moved on the UI thread by Reanimated. */
export function MascotRig({
  mood,
  size,
  ground,
  alive,
  act,
  actId,
  interactive,
  gaze,
  testID,
}: MascotRigProps) {
  const reduceMotion = useReducedMotion();
  const rig = useMemo(() => catRig(mood, ground), [mood, ground]);
  const k = size / FRAME[2];
  const at = (p: Point) => ({
    x: (p[0] - FRAME[0]) * k,
    y: (p[1] - FRAME[1]) * k,
  });
  const peeking = act === 'peek' && !reduceMotion;

  const rot = useSharedValue(rig.rot);
  const sx = useSharedValue(rig.sx);
  const sy = useSharedValue(rig.sy);
  const dy = useSharedValue(rig.dy);
  const cropX = useSharedValue<number>(rig.crop[0]);
  const cropY = useSharedValue<number>(rig.crop[1]);
  const cropW = useSharedValue<number>(rig.crop[2]);
  const breath = useSharedValue(0);
  const hop = useSharedValue(0);
  const squash = useSharedValue(0);
  const earFlip = useSharedValue(0);
  const twitchL = useSharedValue(0);
  const twitchR = useSharedValue(0);
  const eyeOpen = useSharedValue(1);
  const lookUp = useSharedValue(0);
  const coinX = useSharedValue(0);
  const coinY = useSharedValue(0);
  const coinScale = useSharedValue(1);
  const coinSpin = useSharedValue(0);
  const coinToss = useSharedValue(0);
  const pawX = [useSharedValue(0), useSharedValue(0)] as const;
  const pawY = [useSharedValue(0), useSharedValue(0)] as const;
  const pawRot = [useSharedValue(0), useSharedValue(0)] as const;
  const rise = useSharedValue(peeking ? size * 0.8 : 0);
  const fade = useSharedValue(act === 'peek' && reduceMotion ? 0 : 1);
  const touch = useSharedValue<GazePoint | null>(null);
  const [clipped, setClipped] = useState(peeking);
  const box = useAnimatedRef<Animated.View>();

  const shown = useRef<CatRig>(rig);
  // FLIP between moods: each part starts where the old mood drew it and springs to the new one.
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = rig;
    if (from === rig) return;
    const go = (
      value: SharedValue<number>,
      to: number,
      start?: number,
    ) => {
      if (start !== undefined) value.set(start);
      value.set(reduceMotion ? to : withSpring(to, springs.control));
    };
    go(rot, rig.rot);
    go(sx, rig.sx);
    go(sy, rig.sy);
    go(dy, rig.dy);
    go(cropX, rig.crop[0]);
    go(cropY, rig.crop[1]);
    go(cropW, rig.crop[2]);
    go(earFlip, 0, from.ear - rig.ear);
    go(coinX, 0, from.coin[0] - rig.coin[0]);
    go(coinY, 0, from.coin[1] - rig.coin[1]);
    go(coinScale, 1, from.coin[2] / rig.coin[2]);
    rig.paws.forEach(([x, y, r], i) => {
      const [fx, fy, fr] = from.paws[i] ?? [x, y, r];
      go(pawX[i]!, 0, fx - x);
      go(pawY[i]!, 0, fy - y);
      go(pawRot[i]!, 0, fr - r);
    });
    if (from.parts.eyes !== rig.parts.eyes && !reduceMotion) {
      eyeOpen.set(0.1);
      eyeOpen.set(withSpring(1, springs.control));
    }
    // Shared values are stable; the rig is the only input that changes the pose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig, reduceMotion]);

  const unclip = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(unclip.current), []);

  const play = (move: MascotMove) => {
    if (reduceMotion) {
      if (reducedMove(move) === 'fade') {
        fade.set(0);
        fade.set(withTiming(1, { duration: 180 }));
      }
      return;
    }
    const up = { duration: 170, easing: Easing.out(Easing.quad) };
    const down = { duration: 150, easing: Easing.in(Easing.quad) };
    switch (move) {
      case 'hop':
        hop.set(
          withSequence(withTiming(-HOP, up), withTiming(0, down)),
        );
        squash.set(
          withSequence(
            withTiming(-0.03, up),
            withTiming(0, down),
            withTiming(0.07, { duration: 60 }),
            withSpring(0, springs.throw),
          ),
        );
        twitchL.set(
          withDelay(
            320,
            withSequence(
              withTiming(-8, { duration: 60 }),
              withSpring(0, springs.control),
            ),
          ),
        );
        twitchR.set(
          withDelay(
            320,
            withSequence(
              withTiming(-8, { duration: 60 }),
              withSpring(0, springs.control),
            ),
          ),
        );
        return;
      case 'toss': {
        const air = {
          duration: 260,
          easing: Easing.out(Easing.quad),
        };
        const fall = {
          duration: 260,
          easing: Easing.in(Easing.quad),
        };
        coinToss.set(
          withSequence(withTiming(-TOSS, air), withTiming(0, fall)),
        );
        coinSpin.set(
          withSequence(
            withTiming(720, { duration: 520 }),
            withTiming(0, { duration: 0 }),
          ),
        );
        lookUp.set(
          withSequence(withTiming(-GAZE.y, air), withTiming(0, fall)),
        );
        squash.set(
          withDelay(
            520,
            withSequence(
              withTiming(0.05, { duration: 60 }),
              withSpring(0, springs.throw),
            ),
          ),
        );
        return;
      }
      case 'peek':
        setClipped(true);
        rise.set(size * 0.8);
        rise.set(withSpring(0, springs.sheet));
        unclip.current = setTimeout(() => setClipped(false), 700);
        return;
      case 'twitch': {
        const ear = Math.random() < 0.5 ? twitchL : twitchR;
        ear.set(
          withSequence(
            withTiming(12, { duration: 60 }),
            withSpring(0, springs.control),
          ),
        );
        return;
      }
      case 'blink':
        eyeOpen.set(
          withSequence(
            withTiming(0.1, { duration: 70 }),
            withTiming(1, { duration: 110 }),
          ),
        );
        return;
    }
  };
  const playRef = useRef(play);
  playRef.current = play;

  useEffect(() => {
    if (act) playRef.current(act);
  }, [act, actId]);

  const idle = useMemo(
    () => idleFor(mood, { alive, reduceMotion }),
    [mood, alive, reduceMotion],
  );
  const breathMs = idle?.breathMs;
  const blinkEvery = idle?.blinkEvery;
  const twitchEvery = idle?.twitchEvery;
  useEffect(() => {
    if (!breathMs) return;
    breath.set(0);
    breath.set(
      withRepeat(
        withTiming(1, {
          duration: breathMs / 2,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true,
      ),
    );
    return () => {
      cancelAnimation(breath);
      breath.set(withTiming(0, { duration: 200 }));
    };
  }, [breathMs, breath]);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const every = (
      range: Every | null | undefined,
      move: MascotMove,
    ) => {
      if (!range) return;
      const next = () => {
        timers.push(
          setTimeout(() => {
            playRef.current(move);
            next();
          }, between(range)),
        );
      };
      next();
    };
    every(blinkEvery, 'blink');
    every(twitchEvery, 'twitch');
    return () => timers.forEach(clearTimeout);
  }, [blinkEvery, twitchEvery]);

  const base = at(BASE);
  const eyes = at(rig.eyes ?? [120, 131]);
  const coin = at([rig.coin[0], rig.coin[1]]);
  const paws = rig.paws.map(([x, y]) => at([x, y]));
  const ears = [
    at(EAR_PIVOT),
    at([240 - EAR_PIVOT[0], EAR_PIVOT[1]]),
  ] as const;

  const camera = useAnimatedStyle(() => {
    const w = cropW.get();
    return {
      opacity: fade.get(),
      transform: [
        { translateX: ((FRAME[0] - cropX.get()) * size) / w },
        {
          translateY:
            ((FRAME[1] - cropY.get()) * size) / w + rise.get(),
        },
        { scale: FRAME[2] / w },
      ],
    };
  });
  const pose = useAnimatedStyle(() => ({
    transform: [
      { translateY: (dy.get() + hop.get()) * k },
      { rotate: `${rot.get()}deg` },
      {
        scaleX:
          sx.get() *
          (1 + squash.get()) *
          (1 - BREATH * 0.3 * breath.get()),
      },
      {
        scaleY:
          sy.get() * (1 - squash.get()) * (1 + BREATH * breath.get()),
      },
    ],
  }));
  // A droop turns the left tip down and out (counter-clockwise) and the right one clockwise.
  const earL = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-(earFlip.get() + twitchL.get())}deg` }],
  }));
  const earR = useAnimatedStyle(() => ({
    transform: [{ rotate: `${earFlip.get() + twitchR.get()}deg` }],
  }));
  const eyeStyle = useAnimatedStyle(() => {
    const point = touch.get() ?? gaze?.get() ?? null;
    let gx = 0;
    let gy = 0;
    if (point) {
      const m = measure(box);
      if (m) {
        [gx, gy] = gazeOffset(
          point.x - (m.pageX + eyes.x),
          point.y - (m.pageY + eyes.y),
          size * 1.5,
        );
      }
    }
    const ease = (v: number) =>
      reduceMotion ? v : withSpring(v, springs.control);
    return {
      transform: [
        { translateX: ease(gx * k) },
        { translateY: ease((gy + lookUp.get()) * k) },
        { scaleY: eyeOpen.get() },
      ],
    };
  });
  const coinStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 600 },
      { translateX: coinX.get() * k },
      { translateY: (coinY.get() + coinToss.get()) * k },
      { rotateY: `${coinSpin.get()}deg` },
      { scale: coinScale.get() },
    ],
  }));
  const pawL = useAnimatedStyle(() => ({
    transform: [
      { translateX: pawX[0].get() * k },
      { translateY: pawY[0].get() * k },
      { rotate: `${pawRot[0].get()}deg` },
    ],
  }));
  const pawR = useAnimatedStyle(() => ({
    transform: [
      { translateX: pawX[1].get() * k },
      { translateY: pawY[1].get() * k },
      { rotate: `${pawRot[1].get()}deg` },
    ],
  }));
  const pawStyles = [pawL, pawR];

  const layer = (
    key: string,
    xml: string,
    origin: { x: number; y: number },
    style?: object,
  ) =>
    xml ? (
      <Animated.View
        key={key}
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [origin.x, origin.y, 0] },
          style,
        ]}
      >
        <SvgXml
          xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FRAME.join(' ')}">${xml}</svg>`}
          width={size}
          height={size}
        />
      </Animated.View>
    ) : null;

  const p = rig.parts;
  const drawing = (
    <Animated.View
      ref={box}
      style={[{ width: size, height: size }, clipped && styles.clip]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [0, 0, 0] },
          camera,
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transformOrigin: [base.x, base.y, 0] },
            pose,
          ]}
        >
          {layer('ear-l', p.ears[0], ears[0], earL)}
          {layer('ear-r', p.ears[1], ears[1], earR)}
          {layer('body', p.body + p.slot, base)}
          {layer('inner-l', p.innerEars[0], ears[0], earL)}
          {layer('inner-r', p.innerEars[1], ears[1], earR)}
          {layer('eyes', p.eyes, eyes, eyeStyle)}
          {layer('coin', p.coin, coin, coinStyle)}
          {p.paws.map((paw, i) =>
            layer(`paw-${i}`, paw, paws[i]!, pawStyles[i]),
          )}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );

  if (!interactive) return drawing;

  const tap = Gesture.Tap()
    .withTestId(`${testID ?? 'mascot'}.tap`)
    .runOnJS(true)
    .onEnd((_event, success) => {
      if (success) play(tapMove(mood));
    });
  // Never activates, so a scroll view around the cat keeps its scroll; it only reads the finger.
  const finger = Gesture.Manual()
    .onTouchesDown((event) => {
      const t = event.allTouches[0];
      if (t) touch.set({ x: t.absoluteX, y: t.absoluteY });
    })
    .onTouchesMove((event) => {
      const t = event.allTouches[0];
      if (t) touch.set({ x: t.absoluteX, y: t.absoluteY });
    })
    .onTouchesUp(() => touch.set(null))
    .onTouchesCancelled(() => touch.set(null));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(tap, finger)}>
      {drawing}
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
