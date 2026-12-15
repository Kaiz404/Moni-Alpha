import { describe, expect, it } from 'vitest';
import { monthWeeks } from '../month-grid';

describe('monthWeeks', () => {
  it('lays November 2026 out from Monday, padding the first and last weeks', () => {
    const weeks = monthWeeks('2026-11');
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(weeks[1]![0]).toBe('2026-11-02');
    expect(weeks[5]).toEqual(['2026-11-30', null, null, null, null, null, null]);
  });

  it('gives February 2027, which starts on Monday, six weeks too', () => {
    const weeks = monthWeeks('2027-02');
    expect(weeks).toHaveLength(6);
    expect(weeks[0]![0]).toBe('2027-02-01');
    expect(weeks[3]![6]).toBe('2027-02-28');
    expect(weeks[4]).toEqual(Array(7).fill(null));
  });

  it('has six weeks on every month of a year', () => {
    for (let month = 1; month <= 12; month += 1) {
      expect(monthWeeks(`2027-${String(month).padStart(2, '0')}`)).toHaveLength(6);
    }
  });
});
