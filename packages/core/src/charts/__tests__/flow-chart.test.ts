import { describe, expect, it } from 'vitest';
import type { MinorAmount } from '@repo/types';

import type { FlowBucket } from '../../read-model/flow-series';
import { flowChart } from '../flow-chart';

// 0 to 318 px wide with no axis: the plot runs from x 6 to 312, and from y 8 down to the base at 100.
const box = { width: 318, height: 108, axis: 0, top: 8, bottom: 8 };

function bucket(key: string, label: string, spent: number, moneyIn: number): FlowBucket {
  return { key, label, from: key, to: key, spentMinor: spent as MinorAmount, inMinor: moneyIn as MinorAmount };
}

describe('flowChart', () => {
  const chart = flowChart({
    buckets: [bucket('2026-08', 'Aug', 12000, 30000), bucket('2026-09', 'Sep', 100, 0), bucket('2026-10', 'Oct', 0, 0)],
    currency: 'MYR',
    box,
  });

  it('rises in four nice steps from RM0 to above the largest bar', () => {
    expect(chart.labels.map((label) => label.text)).toEqual(['RM0', 'RM100', 'RM200', 'RM300', 'RM400']);
    expect(chart.rows).toEqual([100, 77, 54, 31, 8]);
    expect(chart.grid).toEqual({ left: 6, right: 312, top: 8, base: 100 });
  });

  it('gives each bucket an equal column with Spent then Money in side by side in its middle', () => {
    expect(chart.slots[0]).toEqual({
      key: '2026-08',
      x: 6,
      width: 102,
      centre: 57,
      spent: { x: 39.5, width: 16, top: 72.4 },
      moneyIn: { x: 58.5, width: 16, top: 31 },
      top: 31,
    });
    expect(chart.slots[2]!.x).toBe(210);
  });

  it('keeps a small amount visible, and draws no bar for nothing', () => {
    expect(chart.slots[1]!.spent!.top).toBe(97);
    expect(chart.slots[1]!.moneyIn).toBeNull();
    expect(chart.slots[2]).toMatchObject({ spent: null, moneyIn: null, top: 100 });
  });

  it('labels every bucket under its middle while the labels fit', () => {
    expect(chart.ticks).toEqual([
      { x: 57, text: 'Aug', today: false },
      { x: 159, text: 'Sep', today: false },
      { x: 261, text: 'Oct', today: false },
    ]);
  });

  it('labels every second, third… bucket once they would collide, and narrows the bars', () => {
    const weeks = Array.from({ length: 13 }, (_, index) => bucket(`w${index}`, '15 Jul', 1000, 0));
    const narrow = flowChart({ buckets: weeks, currency: 'MYR', box: { ...box, width: 168 } });
    expect(narrow.ticks.map((tick) => tick.x)).toEqual([12, 72, 132]);
    expect(narrow.slots[0]!.spent!.width).toBeCloseTo(2.7);
  });

  it('keeps a RM40 scale while nothing was spent or came in', () => {
    const flat = flowChart({ buckets: [bucket('1', '1', 0, 0)], currency: 'MYR', box });
    expect(flat.labels.at(-1)!.text).toBe('RM40');
    expect(flat.slots[0]).toMatchObject({ spent: null, moneyIn: null });
  });
});
