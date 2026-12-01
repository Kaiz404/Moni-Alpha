import { describe, expect, it } from 'vitest';

import { nearestDay, niceCeil } from '../month-charts';

describe('niceCeil', () => {
  it('rounds up to 1, 2, 2.5 or 5 of a power of ten', () => {
    expect([0, 7, 1800, 2001, 23000, 61000].map(niceCeil)).toEqual([0, 10, 2000, 2500, 25000, 100000]);
  });
});

describe('nearestDay', () => {
  it('snaps to the closest day and reads null with no days', () => {
    const days = [{ day: 1, x: 10 }, { day: 2, x: 20 }, { day: 3, x: 30 }];
    expect(nearestDay(days, 23)).toEqual({ day: 2, x: 20 });
    expect(nearestDay([], 5)).toBeNull();
  });
});
