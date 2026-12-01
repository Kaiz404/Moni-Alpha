import { catRig } from '@repo/brand';

import type { MascotMood } from '@/components/brand/mascot-art.generated';

/** One-shot moves a caller can ask for. */
export const MASCOT_ACTS = ['hop', 'toss', 'peek'] as const;
export type MascotAct = (typeof MASCOT_ACTS)[number];

/** Everything the rig can do once: the acts, plus the small moves idle life and taps use. */
export type MascotMove = MascotAct | 'twitch' | 'blink';

/** The wait in ms between two of the same idle move, picked at random in this range. */
export type Every = readonly [number, number];

export type Idle = {
  /** One full breath, in and out. */
  readonly breathMs: number;
  /** Null when the eyes are shut or hidden. */
  readonly blinkEvery: Every | null;
  readonly twitchEvery: Every;
};

/**
 * The idle life of a cat left on screen: breathing, blinks and ear twitches, slower when it sleeps.
 * None unless the caller asks for it, since working screens stay calm, and none under Reduce Motion.
 */
export function idleFor(
  mood: MascotMood,
  { alive, reduceMotion }: { alive: boolean; reduceMotion: boolean },
): Idle | null {
  if (!alive || reduceMotion) return null;
  const sleepy = mood === 'sleepy';
  return {
    breathMs: sleepy ? 4200 : 3000,
    blinkEvery: catRig(mood).blinks ? [2400, 6000] : null,
    twitchEvery: sleepy ? [9000, 16000] : [5000, 11000],
  };
}

/**
 * What a tap on the cat does. A celebrating cat tosses its coin, a sleeping one only flicks an ear,
 * and every other cat hops. Never a startle or a sulk.
 */
export function tapMove(mood: MascotMood): MascotMove {
  if (mood === 'celebrate') return 'toss';
  if (mood === 'sleepy') return 'twitch';
  return 'hop';
}

/** A move under Reduce Motion: a peek becomes a fade and everything else stays still. */
export function reducedMove(move: MascotMove): 'fade' | null {
  return move === 'peek' ? 'fade' : null;
}

/** How far the eyes travel toward a finger, in 240-grid units. */
export const GAZE = { x: 5, y: 4 } as const;

/**
 * Where the eyes look for a finger `dx`, `dy` points away from them: toward it, further the further
 * it is, until `reach` points away, then they hold at the edge of their travel.
 */
export function gazeOffset(dx: number, dy: number, reach: number): readonly [number, number] {
  'worklet';
  const length = Math.hypot(dx, dy);
  if (length === 0) return [0, 0];
  const pull = Math.min(1, length / reach);
  return [(dx / length) * pull * GAZE.x, (dy / length) * pull * GAZE.y];
}
