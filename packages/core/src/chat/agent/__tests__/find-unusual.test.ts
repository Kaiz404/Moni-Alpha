import { describe, expect, it } from 'vitest';

import { agentTool } from '../tools';
import type { ToolContext } from '../types';
import { CTX, GROCERIES, id, PROJECTION, projectionOf, row, TRANSPORT } from './fixture';

const BILLS = 'c-bills';

const ROWS = [
  row(1, [9, 3], 17.9, 'Spotify', { categoryId: BILLS }),
  row(2, [10, 3], 17.9, 'Spotify', { categoryId: BILLS }),
  row(3, [11, 3], 17.9, 'Spotify', { categoryId: BILLS }),
  row(4, [12, 3], 17.9, 'SPOTIFY P2F81', { categoryId: BILLS }),
  row(5, [12, 3], 17.9, 'Spotify', { categoryId: BILLS }),
  row(6, [9, 10], 15, 'Grab', { categoryId: TRANSPORT }),
  row(7, [10, 10], 12, 'Grab', { categoryId: TRANSPORT }),
  row(8, [11, 10], 18, 'Grab', { categoryId: TRANSPORT }),
  row(9, [11, 20], 14, 'Grab', { categoryId: TRANSPORT }),
  row(10, [12, 2], 62, 'Grab', { categoryId: TRANSPORT }),
  row(11, [9, 15], 80, 'Tesco', { categoryId: GROCERIES }),
  row(12, [10, 15], 90, 'Tesco', { categoryId: GROCERIES }),
  row(13, [11, 15], 85, 'Tesco', { categoryId: GROCERIES }),
  row(14, [10, 1], 70, 'Jaya Grocer', { categoryId: GROCERIES }),
  row(15, [11, 1], 75, 'Jaya Grocer', { categoryId: GROCERIES }),
  row(16, [12, 4], 85, 'Tesco', { categoryId: GROCERIES }),
  row(17, [12, 5], 260, 'Village Grocer', { categoryId: GROCERIES }),
  row(18, [12, 1], 99.9, 'Uniqlo'),
  row(19, [12, 1], 99.9, 'Uniqlo', { analysisExcluded: true, balanceCorrection: true }),
];

const ctx: ToolContext = {
  ...CTX,
  projection: projectionOf(ROWS, Object.values(PROJECTION.walletsById), {
    categoriesById: PROJECTION.categoriesById,
  }),
};

function findUnusual(input: unknown) {
  const tool = agentTool('find_unusual')!;
  return tool.run(ctx, tool.input.parse(input)).result;
}

describe('find_unusual', () => {
  it('finds a charge made twice, charges far above the usual, and new merchants this month', () => {
    expect(findUnusual({ period: 'this_month' })).toEqual({
      currency: 'MYR',
      range: '2026-12-01 to 2026-12-06',
      chargedTwice: [
        {
          merchant: 'Spotify',
          amount: 'RM17.90',
          times: 2,
          rows: [
            {
              id: id(5),
              date: '2026-12-03',
              weekday: 'Thu',
              type: 'expense',
              amount: '−RM17.90',
              merchant: 'Spotify',
              category: 'Bills & Utilities',
              wallet: 'Maybank',
            },
            {
              id: id(4),
              date: '2026-12-03',
              weekday: 'Thu',
              type: 'expense',
              amount: '−RM17.90',
              merchant: 'SPOTIFY P2F81',
              category: 'Bills & Utilities',
              wallet: 'Maybank',
            },
          ],
        },
      ],
      unusualCharges: [
        {
          id: id(10),
          date: '2026-12-02',
          weekday: 'Wed',
          type: 'expense',
          amount: '−RM62.00',
          merchant: 'Grab',
          category: 'Transportation',
          wallet: 'Maybank',
          usual: 'RM14.50',
          usualFor: 'Grab',
        },
        {
          id: id(17),
          date: '2026-12-05',
          weekday: 'Sat',
          type: 'expense',
          amount: '−RM260.00',
          merchant: 'Village Grocer',
          category: 'Groceries',
          wallet: 'Maybank',
          usual: 'RM82.50',
          usualFor: 'Groceries',
        },
      ],
      newMerchants: [
        { merchant: 'Uniqlo', firstDate: '2026-12-01', count: 1, spent: 'RM99.90' },
        { merchant: 'Village Grocer', firstDate: '2026-12-05', count: 1, spent: 'RM260.00' },
      ],
      newMerchantCount: 2,
    });
  });

  it('reads the last 30 days by default, and says when there is no history to call a merchant new', () => {
    expect(findUnusual({})).toMatchObject({ range: '2026-11-07 to 2026-12-06' });
    expect(findUnusual({ period: 'this_year' })).toMatchObject({
      range: '2026-01-01 to 2026-12-06',
      newMerchants: null,
      note: 'no spending before this range, so every merchant is new',
    });
  });

  it('finds nothing in a currency with no spending', () => {
    expect(findUnusual({ currency: 'SGD' })).toEqual({
      currency: 'SGD',
      range: '2026-11-07 to 2026-12-06',
      chargedTwice: [],
      unusualCharges: [],
      newMerchants: null,
      note: 'no spending before this range, so every merchant is new',
    });
  });

  it('leaves a daily habit out, and sends two rows of a bill charged three times', () => {
    const toll = (n: number, month: number, day: number) =>
      row(n, [month, day], 2.1, 'PLUS Toll', { categoryId: TRANSPORT });
    const tolls = [
      ...Array.from({ length: 30 }, (_, i) => toll(100 + i, 11, i + 1)),
      ...Array.from({ length: 6 }, (_, i) => toll(130 + i, 12, i + 1)),
    ];
    const shell = [1, 2, 3].map((n) =>
      row(200 + n, [12, 5], 50, 'Shell', { categoryId: TRANSPORT }),
    );
    const habits: ToolContext = {
      ...CTX,
      projection: projectionOf([...tolls, ...shell], Object.values(PROJECTION.walletsById), {
        categoriesById: PROJECTION.categoriesById,
      }),
    };
    const tool = agentTool('find_unusual')!;
    const { chargedTwice } = tool.run(habits, tool.input.parse({ period: 'this_month' }))
      .result as {
      chargedTwice: { merchant: string; times: number; rows: { id: string }[] }[];
    };
    expect(
      chargedTwice.map(({ merchant, times, rows }) => ({
        merchant,
        times,
        rows: rows.map((r) => r.id),
      })),
    ).toEqual([{ merchant: 'Shell', times: 3, rows: [id(203), id(202)] }]);
  });
});
