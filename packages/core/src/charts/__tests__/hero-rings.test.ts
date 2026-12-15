import { describe, expect, it } from 'vitest';

import { heroRingAt, heroRings, heroRingTracks } from '../hero-rings';

/** `count` categories, a to i, spending 900, 800, 700 and so on. */
const spent = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    categoryId: 'abcdefghi'[index]!,
    amountMinor: 900 - index * 100,
  }));

const category = (categoryId: string, amountMinor: number) => ({ kind: 'category', categoryId, amountMinor });

describe('heroRings', () => {
  it('draws one faint ring and nothing on it when nothing was spent', () => {
    expect(heroRings(spent(0), 148)).toEqual({ slices: [], stroke: 16, radii: [65] });
  });

  it('draws one thick ring for one category', () => {
    expect(heroRings(spent(1), 148)).toEqual({ slices: [category('a', 900)], stroke: 16, radii: [65] });
  });

  it('draws two rings for two categories, thinner', () => {
    expect(heroRings(spent(2), 148)).toEqual({
      slices: [category('a', 900), category('b', 800)],
      stroke: 14.5,
      radii: [65.75, 47.25],
    });
  });

  it('draws four rings at 11, 15 apart', () => {
    expect(heroRings(spent(4), 148)).toEqual({
      slices: [category('a', 900), category('b', 800), category('c', 700), category('d', 600)],
      stroke: 11,
      radii: [67.5, 52.5, 37.5, 22.5],
    });
  });

  it('draws six rings at 8 with no Other', () => {
    expect(heroRings(spent(6), 148)).toEqual({
      slices: [
        category('a', 900),
        category('b', 800),
        category('c', 700),
        category('d', 600),
        category('e', 500),
        category('f', 400),
      ],
      stroke: 8,
      radii: [69, 57, 45, 33, 21, 9],
    });
  });

  it('keeps the top five from seven categories and puts the other two in Other', () => {
    expect(heroRings(spent(7), 148)).toEqual({
      slices: [
        category('a', 900),
        category('b', 800),
        category('c', 700),
        category('d', 600),
        category('e', 500),
        { kind: 'other', count: 2, amountMinor: 700 },
      ],
      stroke: 8,
      radii: [69, 57, 45, 33, 21, 9],
    });
  });

  it('folds four of nine categories into Other', () => {
    expect(heroRings(spent(9), 148)).toEqual({
      slices: [
        category('a', 900),
        category('b', 800),
        category('c', 700),
        category('d', 600),
        category('e', 500),
        { kind: 'other', count: 4, amountMinor: 1000 },
      ],
      stroke: 8,
      radii: [69, 57, 45, 33, 21, 9],
    });
  });

  it('puts the biggest category outermost whatever order it comes in', () => {
    const rings = heroRings(
      [
        { categoryId: 'small', amountMinor: 100 },
        { categoryId: 'big', amountMinor: 500 },
      ],
      148,
    );
    expect(rings.slices).toEqual([category('big', 500), category('small', 100)]);
  });
});

describe('heroRingAt', () => {
  it('finds the ring under the finger, the gaps going to the nearest', () => {
    const six = heroRings(spent(6), 148);
    expect([77, 72, 69, 62, 50, 33, 22, 2, 1].map((distance) => heroRingAt(six, distance))).toEqual([0, 0, 0, 1, 2, 3, 4, 5, 5]);
  });

  it('finds nothing in the middle or past the outermost ring', () => {
    const six = heroRings(spent(6), 148);
    expect([78, 104, 0.5].map((distance) => heroRingAt(six, distance))).toEqual([null, null, null]);
    const one = heroRings(spent(1), 148);
    expect([78, 77, 53, 52, 0].map((distance) => heroRingAt(one, distance))).toEqual([null, 0, 0, null, null]);
  });

  it('finds nothing when nothing was spent', () => {
    expect(heroRingAt(heroRings(spent(0), 148), 65)).toBeNull();
  });
});

describe('heroRingTracks', () => {
  it('places the loaded rings for a count, one ring at least and six at most', () => {
    expect(heroRingTracks(4, 148)).toEqual({ stroke: 11, radii: [67.5, 52.5, 37.5, 22.5] });
    expect(heroRingTracks(0, 148)).toEqual({ stroke: 16, radii: [65] });
    expect(heroRingTracks(9, 148).radii).toHaveLength(6);
  });
});
