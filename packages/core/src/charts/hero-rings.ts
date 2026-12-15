import { foldSlices, type CategoryAmount, type CategorySlice } from '../read-model/category-periods';

/** Home's hero draws a ring for each category spent on, up to this many; from seven, the top five and Other. */
export const HERO_RINGS_MOST = 6;
/** Between two rings, edge to edge. */
const RING_GAP = 4;

/** Home's rings hero for a period (#266): what each ring shows, how thick the rings are, and where each sits. */
export type HeroRings = {
  /** Biggest first, Other last; empty when nothing was spent. */
  slices: CategorySlice[];
  /** Every ring's stroke: 16 for one ring, 11 for four, 8 for six. */
  stroke: number;
  /** Each ring's radius in the box, outermost first: one a slice, or the one faint ring when nothing was spent. */
  radii: number[];
};

/** The rings for the period's spending, biggest outermost, in a `box`-wide square. */
export function heroRings(amounts: readonly CategoryAmount[], box: number): HeroRings {
  const slices = foldSlices(amounts, HERO_RINGS_MOST);
  return { slices, ...heroRingTracks(slices.length, box) };
}

/** Where `count` rings sit and how thick they are: the loaded hero's geometry, and its skeleton's before the data. */
export function heroRingTracks(count: number, box: number): Pick<HeroRings, 'stroke' | 'radii'> {
  const rings = Math.min(Math.max(count, 1), HERO_RINGS_MOST);
  const stroke = ringStroke(rings);
  const outer = box / 2 - stroke / 2 - 1;
  return { stroke, radii: Array.from({ length: rings }, (_, ring) => outer - ring * (stroke + RING_GAP)) };
}

/** 16 for one ring, 11 for four, 8 for six, on straight lines between, to the half pixel. */
function ringStroke(count: number): number {
  const exact = count <= 4 ? 16 - ((count - 1) * 5) / 3 : 11 - (count - 4) * 1.5;
  return Math.round(exact * 2) / 2;
}

/**
 * The ring a finger `distance` from the centre is on: the nearest one, so the gaps count too. Null in
 * the middle, past the outermost ring, and when nothing was spent. Runs on the phone's UI thread.
 */
export function heroRingAt(rings: HeroRings, distance: number): number | null {
  'worklet';
  const count = rings.slices.length;
  if (count === 0) return null;
  const reach = rings.stroke / 2 + RING_GAP;
  if (distance > rings.radii[0]! + reach || distance < rings.radii[count - 1]! - reach) return null;
  let nearest = 0;
  for (let ring = 1; ring < count; ring++) {
    if (Math.abs(rings.radii[ring]! - distance) < Math.abs(rings.radii[nearest]! - distance)) nearest = ring;
  }
  return nearest;
}
