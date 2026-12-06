import type { MinorAmount } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { agentTool } from '../tools';
import type { SplitDefinition } from '@repo/types';

import type { FinanceTransaction } from '../../../read-model/types';
import { planSplit } from '../../../split/plan';
import type { ToolContext, ToolOutput } from '../types';
import { CTX, FOOD, GROCERIES, id, TRANSPORT } from './fixture';

function call(name: string, input: unknown): ToolOutput {
  const tool = agentTool(name)!;
  return tool.run(CTX, tool.input.parse(input));
}

describe('draft_split', () => {
  it("splits all of today's expenses with Ben and Raj, leaving the loan to Ben out", () => {
    const { result, drafts: [draft] = [] } = call('draft_split', {
      filter: { period: 'today' },
      people: ['Ben', 'Raj'],
    });
    expect(draft).toEqual({
      kind: 'split',
      definition: {
        currency: 'MYR',
        people: [
          { key: 'me', name: 'Me' },
          { key: 'ben', name: 'Ben' },
          { key: 'raj', name: 'Raj' },
        ],
        sources: [
          { transactionId: id(13), method: 'evenly', people: ['me', 'ben', 'raj'] },
          { transactionId: id(14), method: 'evenly', people: ['me', 'ben', 'raj'] },
        ],
      },
    });
    expect(result).toEqual({
      currency: 'MYR',
      bills: [
        {
          id: id(13),
          date: '2026-12-06',
          weekday: 'Sun',
          merchant: 'Nasi Kandar Pelita',
          amount: 'RM45.90',
        },
        { id: id(14), date: '2026-12-06', weekday: 'Sun', merchant: 'Grab', amount: 'RM20.00' },
      ],
      billsTotal: 'RM65.90',
      perPerson: [
        { name: 'Me', share: 'RM21.98' },
        { name: 'Ben', share: 'RM21.96' },
        { name: 'Raj', share: 'RM21.96' },
      ],
      myShare: 'RM21.98',
      othersOweMe: 'RM43.92',
      note: 'Nothing is saved until the user confirms the card.',
    });
  });

  it('refuses made-up names for people the user did not name', () => {
    for (const people of [
      ['Friend 1', 'Friend 2'],
      ['flatmate 1', 'flatmate 2'],
      ['Ben', 'guest'],
      ['Person A'],
    ])
      expect(call('draft_split', { filter: { period: 'today' }, people })).toEqual({
        result: {
          error: `${people.find((name) => name !== 'Ben')} is not a name: ask the user for their names`,
        },
      });
    expect(
      call('draft_split', { filter: { period: 'today' }, people: ['Guestina'] }).drafts,
    ).toHaveLength(1);
  });

  it('takes several merchants in one filter, so one draft covers two named bills', () => {
    const { drafts: [draft] = [] } = call('draft_split', {
      filter: { merchant: ['nasi kandar', 'grab'], period: 'today' },
      people: ['Ben'],
    });
    expect(
      draft?.kind === 'split' && draft.definition.sources.map((source) => source.transactionId),
    ).toEqual([id(13), id(14)]);
  });

  it("takes the bills from the shares' ids when it gets no ids or filter", () => {
    const { drafts } = call('draft_split', {
      people: ['Ben'],
      shares: [{ id: id(14), method: 'evenly' }],
    });
    expect(drafts?.map((d) => d.kind === 'split' && d.definition.sources)).toEqual([
      [{ transactionId: id(14), method: 'evenly', people: ['me', 'ben'] }],
    ]);
  });

  it('gives the user the rest of a bill when amounts leave the user out', () => {
    const { result, drafts } = call('draft_split', {
      ids: [id(13)],
      people: ['Ben', 'Raj'],
      shares: [
        {
          method: 'amounts',
          amounts: [
            { person: 'Ben', amount: 20 },
            { person: 'Raj', amount: 15 },
          ],
        },
      ],
    });
    expect(drafts?.map((d) => d.kind === 'split' && d.definition.sources)).toEqual([
      [{ transactionId: id(13), method: 'amounts', amounts: { ben: 2000, raj: 1500, me: 1090 } }],
    ]);
    expect(result).toMatchObject({ myShare: 'RM10.90', othersOweMe: 'RM35.00' });
  });

  it('takes amounts and items per bill, spreading the rest of an itemised bill by what each had', () => {
    const { result, drafts: [draft] = [] } = call('draft_split', {
      ids: [id(13), id(14)],
      people: ['Ben Tan'],
      shares: [
        {
          id: id(13),
          method: 'items',
          items: [
            { label: 'Nasi lemak', amount: 15, people: ['me'] },
            { label: 'Mee goreng', amount: 25, people: ['Ben Tan'] },
          ],
        },
        {
          id: id(14),
          method: 'amounts',
          amounts: [
            { person: 'me', amount: 5 },
            { person: 'ben tan', amount: 15 },
          ],
        },
      ],
    });
    expect(draft).toMatchObject({
      definition: {
        people: [
          { key: 'me', name: 'Me' },
          { key: 'ben-tan', name: 'Ben Tan' },
        ],
        sources: [
          {
            transactionId: id(13),
            method: 'items',
            items: [
              { label: 'Nasi lemak', amountMinor: 1500, people: ['me'] },
              { label: 'Mee goreng', amountMinor: 2500, people: ['ben-tan'] },
            ],
            extrasMinor: 590,
          },
          { transactionId: id(14), method: 'amounts', amounts: { me: 500, 'ben-tan': 1500 } },
        ],
      },
    });
    expect(result).toMatchObject({
      perPerson: [
        { name: 'Me', share: 'RM22.22' },
        { name: 'Ben Tan', share: 'RM43.68' },
      ],
    });
  });

  it('returns an error the model can fix, and no draft, when the amounts miss the bill', () => {
    expect(
      call('draft_split', {
        ids: [id(14)],
        people: ['Ben'],
        shares: [
          {
            id: id(14),
            method: 'amounts',
            amounts: [
              { person: 'Ben', amount: 12 },
              { person: 'me', amount: 5 },
            ],
          },
        ],
      }),
    ).toEqual({
      result: {
        error:
          'the amounts for Grab add up to RM17.00, the bill is RM20.00: ask the user for the right amounts, never pick them yourself',
      },
    });
    expect(
      call('draft_split', {
        ids: [id(14)],
        people: ['Ben'],
        shares: [{ id: id(14), method: 'evenly', people: ['Chloe'] }],
      }),
    ).toEqual({
      result: { error: 'Chloe is not in people' },
    });
    expect(call('draft_split', { people: ['Ben'] })).toEqual({
      result: { error: 'give ids or a filter; a bill id is in get_receipt or search_transactions' },
    });
    expect(call('draft_split', { ids: [id(15)], people: ['Ben'] })).toEqual({
      result: { error: 'no spending matches; only expenses can be changed or split' },
    });
    expect(
      call('draft_split', {
        filter: { period: 'this_month', currency: 'MYR' },
        ids: [id(13), id(16)],
        people: ['Ben'],
      }),
    ).toMatchObject({ result: { drafts: 2 } });
  });

  it('keys people by name in any script, and refuses only the same name twice', () => {
    const { result, drafts: [draft] = [] } = call('draft_split', {
      ids: [id(14)],
      people: ['陈伟', '李娜'],
      shares: [
        {
          method: 'amounts',
          amounts: [
            { person: 'me', amount: 5 },
            { person: '陈伟', amount: 7 },
            { person: '李娜', amount: 8 },
          ],
        },
      ],
    });
    expect(result).toMatchObject({
      perPerson: [
        { name: 'Me', share: 'RM5.00' },
        { name: '陈伟', share: 'RM7.00' },
        { name: '李娜', share: 'RM8.00' },
      ],
    });
    const keys = (draft as { definition: SplitDefinition }).definition.people.map((p) => p.key);
    expect(new Set(keys).size).toBe(3);
    expect(call('draft_split', { ids: [id(14)], people: ['Ben', ' ben '] })).toEqual({
      result: { error: 'Ben is named twice; give each person once' },
    });
    expect(
      call('draft_split', { ids: [id(14)], people: ['Ben', 'Ben.'] }).drafts?.[0],
    ).toMatchObject({
      definition: { people: [{ name: 'Me' }, { name: 'Ben' }, { name: 'Ben.' }] },
    });
  });

  it('refuses items that add up to more than the bill, and two shares for one bill', () => {
    expect(
      call('draft_split', {
        ids: [id(14)],
        people: ['Ben'],
        shares: [
          {
            method: 'items',
            items: [
              { label: 'Ride', amount: 30, people: ['Ben'] },
              { label: 'Toll', amount: 20, people: ['me'] },
            ],
          },
        ],
      }),
    ).toEqual({ result: { error: 'the items for Grab add up to RM50.00, the bill is RM20.00' } });
    expect(
      call('draft_split', {
        ids: [id(14)],
        people: ['Ben'],
        shares: [
          { method: 'evenly' },
          { id: id(14), method: 'amounts', amounts: [{ person: 'Ben', amount: 20 }] },
        ],
      }),
    ).toEqual({ result: { error: 'Grab has two shares; give each bill one' } });
  });

  it('drafts one split per currency in one call when the bills span currencies', () => {
    const weekend = { from: '2026-12-03', to: '2026-12-04' };
    const { result, drafts } = call('draft_split', { filter: weekend, people: ['Jun'] });
    expect(drafts?.map((d) => d.kind === 'split' && d.definition)).toEqual([
      {
        currency: 'MYR',
        people: [
          { key: 'me', name: 'Me' },
          { key: 'jun', name: 'Jun' },
        ],
        sources: [{ transactionId: id(12), method: 'evenly', people: ['me', 'jun'] }],
      },
      {
        currency: 'SGD',
        people: [
          { key: 'me', name: 'Me' },
          { key: 'jun', name: 'Jun' },
        ],
        sources: [{ transactionId: id(16), method: 'evenly', people: ['me', 'jun'] }],
      },
    ]);
    expect(result).toEqual({
      drafts: 2,
      note: 'Made 2 drafts, one per currency (MYR, SGD): the user confirms each card, and amounts in different currencies are never added together. Nothing is saved until the user confirms the card.',
      splits: [
        {
          currency: 'MYR',
          bills: [
            {
              id: id(12),
              date: '2026-12-04',
              weekday: 'Fri',
              merchant: 'Tesco',
              amount: 'RM88.80',
            },
          ],
          billsTotal: 'RM88.80',
          perPerson: [
            { name: 'Me', share: 'RM44.40' },
            { name: 'Jun', share: 'RM44.40' },
          ],
          myShare: 'RM44.40',
          othersOweMe: 'RM44.40',
        },
        {
          currency: 'SGD',
          bills: [
            {
              id: id(16),
              date: '2026-12-03',
              weekday: 'Thu',
              merchant: 'Din Tai Fung',
              amount: 'S$78.40',
            },
          ],
          billsTotal: 'S$78.40',
          perPerson: [
            { name: 'Me', share: 'S$39.20' },
            { name: 'Jun', share: 'S$39.20' },
          ],
          myShare: 'S$39.20',
          othersOweMe: 'S$39.20',
        },
      ],
    });
  });

  it('lists the currencies for a category change, which reads one currency', () => {
    expect(
      call('draft_change_category', {
        filter: { from: '2026-12-03', to: '2026-12-04' },
        categoryId: FOOD,
      }).result,
    ).toMatchObject({
      byCurrency: [
        { currency: 'MYR', count: 1, total: 'RM88.80' },
        { currency: 'SGD', count: 1, total: 'S$78.40' },
      ],
    });
  });
});

describe('draft_change_category', () => {
  it("drafts moving Grab rides out of Food, with this month's budgets after", () => {
    const { result, drafts: [draft] = [] } = call('draft_change_category', {
      filter: { merchant: 'grab', period: 'last_90d' },
      categoryId: TRANSPORT,
    });
    expect(draft).toEqual({
      kind: 'category',
      draft: {
        from: { id: FOOD, name: 'Food & Dining' },
        to: { id: TRANSPORT, name: 'Transportation' },
        alreadyThere: null,
        rows: [
          {
            id: id(11),
            type: 'expense',
            analysisExcluded: false,
            debtActivityId: null,
            merchant: 'Grab',
            categoryId: FOOD,
            amountMinor: 1500,
            day: '2026-12-02',
            name: 'Grab',
          },
          {
            id: id(7),
            type: 'expense',
            analysisExcluded: false,
            debtActivityId: null,
            merchant: 'Grab',
            categoryId: FOOD,
            amountMinor: 2500,
            day: '2026-11-20',
            name: 'Grab',
          },
        ],
        totalMinor: 4000,
      },
    });
    expect(result).toMatchObject({
      count: 2,
      total: 'RM40.00',
      from: 'Food & Dining',
      to: 'Transportation',
      rows: [{ id: id(11) }, { id: id(7) }],
      thisMonthAfter: {
        to: { name: 'Transportation', spentAfter: 'RM35.00', budget: 'RM200.00' },
        from: { name: 'Food & Dining', spentAfter: 'RM66.90', budget: 'RM600.00' },
      },
    });
  });

  it('moves rows by id from several categories, and refuses an unknown category or rows already there', () => {
    const { result, drafts: [draft] = [] } = call('draft_change_category', {
      ids: [id(12), id(13)],
      categoryId: FOOD,
    });
    expect(result).toMatchObject({
      count: 1,
      total: 'RM88.80',
      from: 'Groceries',
      to: 'Food & Dining',
    });
    expect(draft?.kind === 'category' && draft.draft.from).toEqual({
      id: GROCERIES,
      name: 'Groceries',
    });
    expect(call('draft_change_category', { ids: [id(13)], categoryId: 'c-nope' })).toEqual({
      result: { error: 'no expense category c-nope; get ids from get_context' },
    });
    expect(call('draft_change_category', { ids: [id(13)], categoryId: FOOD })).toEqual({
      result: { error: 'they are already in Food & Dining' },
    });
    expect(call('draft_change_category', { ids: ['nope'], categoryId: FOOD })).toEqual({
      result: { error: 'no transaction nope' },
    });
  });
});

describe('receipts', () => {
  const RECEIPT = {
    lines: [
      { name: 'Nasi kandar', quantity: 1, amountMinor: 2000 },
      { name: 'Teh tarik', quantity: 1, amountMinor: 450 },
      { name: 'Roti canai', quantity: 3, amountMinor: 1500 },
    ],
    totalMinor: 4590,
    subtotalMinor: 3950,
    taxMinor: 240,
    serviceChargeMinor: 400,
    discountMinor: null,
    linesMatchTotal: true,
  };
  const withReceipt = (over: Partial<FinanceTransaction> = {}): ToolContext => {
    const bill = {
      ...CTX.projection.transactionsById[id(13)]!,
      metadata: { receipt: RECEIPT },
      ...over,
    };
    return {
      ...CTX,
      projection: {
        ...CTX.projection,
        transactionsById: { ...CTX.projection.transactionsById, [id(13)]: bill },
      },
    };
  };
  const run = (ctx: ToolContext, name: string, input: unknown) => {
    const tool = agentTool(name)!;
    return tool.run(ctx, tool.input.parse(input));
  };

  it('reads the lines with their numbers, tax and service', () => {
    expect(run(withReceipt(), 'get_receipt', { id: id(13) }).result).toEqual({
      bill: {
        id: id(13),
        date: '2026-12-06',
        weekday: 'Sun',
        merchant: 'Nasi Kandar Pelita',
        amount: 'RM45.90',
      },
      lines: [
        { line: 1, name: 'Nasi kandar', amount: 'RM20.00' },
        { line: 2, name: 'Teh tarik', amount: 'RM4.50' },
        { line: 3, name: 'Roti canai', quantity: 3, amount: 'RM15.00' },
      ],
      tax: 'RM2.40',
      serviceCharge: 'RM4.00',
      paid: 'RM45.90',
    });
  });

  it('splits by receipt line numbers, shares the rest, and spreads tax and service by what each had', () => {
    const { drafts: [draft] = [] } = run(withReceipt(), 'draft_split', {
      ids: [id(13)],
      people: ['Ben', 'Raj'],
      shares: [
        {
          id: id(13),
          method: 'receipt',
          lines: [
            { line: 1, people: ['Ben'] },
            { line: 2, people: ['Raj'] },
          ],
        },
      ],
    });
    expect(draft?.kind).toBe('split');
    const definition = (draft as { definition: SplitDefinition }).definition;
    expect(definition.sources).toEqual([
      {
        transactionId: id(13),
        method: 'items',
        items: [
          { label: 'Nasi kandar', amountMinor: 2000, people: ['ben'] },
          { label: 'Teh tarik', amountMinor: 450, people: ['raj'] },
          { label: 'Roti canai', amountMinor: 1500, people: ['me', 'ben', 'raj'] },
        ],
        extrasMinor: 640,
      },
    ]);
    expect(planSplit(definition, { [id(13)]: 4590 })).toMatchObject({
      totals: { me: 582, ben: 2905, raj: 1103 },
    });
  });

  it('gives the lines left out to the user when the rest is theirs, and lists who pays each line', () => {
    const mydin = withReceipt({
      merchant: 'Mydin',
      amountMinor: 6430 as MinorAmount,
      metadata: {
        receipt: {
          lines: [
            { name: 'Beras 10kg', quantity: 1, amountMinor: 3290 },
            { name: 'Minyak Masak 5kg', quantity: 1, amountMinor: 1250 },
            { name: 'Telur Gred A 30 biji', quantity: 1, amountMinor: 1480 },
            { name: 'Sabun', quantity: 1, amountMinor: 410 },
          ],
          totalMinor: 6430,
          subtotalMinor: 6430,
          taxMinor: null,
          serviceChargeMinor: null,
          discountMinor: null,
          linesMatchTotal: true,
        },
      },
    });
    const { result } = run(mydin, 'draft_split', {
      ids: [id(13)],
      people: ['Farah'],
      shares: [
        {
          method: 'receipt',
          lines: [
            { line: 1, people: ['Farah'] },
            { line: 3, people: ['Farah'] },
          ],
          people: ['me'],
        },
      ],
    });
    expect(result).toMatchObject({
      bills: [
        {
          id: id(13),
          merchant: 'Mydin',
          amount: 'RM64.30',
          lines: [
            { line: 1, name: 'Beras 10kg', amount: 'RM32.90', paidBy: ['Farah'] },
            { line: 2, name: 'Minyak Masak 5kg', amount: 'RM12.50', paidBy: ['Me'] },
            { line: 3, name: 'Telur Gred A 30 biji', amount: 'RM14.80', paidBy: ['Farah'] },
            { line: 4, name: 'Sabun', amount: 'RM4.10', paidBy: ['Me'] },
          ],
        },
      ],
      perPerson: [
        { name: 'Me', share: 'RM16.60' },
        { name: 'Farah', share: 'RM47.70' },
      ],
      othersOweMe: 'RM47.70',
    });
  });

  it('refuses typed items on a bill whose receipt Moni has read, and items far short of a bill', () => {
    const items = (amount: number) => [
      { label: 'Nasi kandar', amount, people: ['Ben'] },
      { label: 'Teh tarik', amount, people: ['me'] },
    ];
    expect(
      run(withReceipt(), 'draft_split', {
        ids: [id(13)],
        people: ['Ben'],
        shares: [{ method: 'items', items: items(20) }],
      }).result,
    ).toEqual({
      error:
        'Nasi Kandar Pelita has a receipt Moni has read: use method receipt with the line numbers from get_receipt',
    });
    expect(
      run(CTX, 'draft_split', {
        ids: [id(14)],
        people: ['Ben'],
        shares: [{ method: 'items', items: items(1) }],
      }).result,
    ).toEqual({
      error:
        'the items for Grab add up to RM2.00 of the RM20.00 bill: give every item at its real price, or split it evenly or by amounts',
    });
  });

  it('finds the bill by a filter, so no search comes first', () => {
    const ctx = withReceipt();
    expect(
      run(ctx, 'get_receipt', { filter: { merchant: 'nasi kandar', period: 'today' } }).result,
    ).toEqual(run(ctx, 'get_receipt', { id: id(13) }).result);
    expect(run(ctx, 'get_receipt', { filter: { merchant: 'Tesco' } }).result).toEqual({
      error: 'no bill with a receipt Moni has read matches that filter',
    });
    expect(run(ctx, 'get_receipt', {}).result).toEqual({ error: 'give the bill id or a filter' });
  });

  it('lists the bills when a filter finds several receipts', () => {
    const tesco = { ...CTX.projection.transactionsById[id(12)]!, metadata: { receipt: RECEIPT } };
    const ctx = withReceipt();
    ctx.projection = {
      ...ctx.projection,
      transactionsById: { ...ctx.projection.transactionsById, [id(12)]: tesco },
    };
    expect(run(ctx, 'get_receipt', { filter: { period: 'this_month' } }).result).toEqual({
      error: '2 bills with a receipt match; call again with one id',
      bills: [
        {
          id: id(13),
          date: '2026-12-06',
          weekday: 'Sun',
          merchant: 'Nasi Kandar Pelita',
          amount: 'RM45.90',
        },
        { id: id(12), date: '2026-12-04', weekday: 'Fri', merchant: 'Tesco', amount: 'RM88.80' },
      ],
    });
  });

  it('splits one bill found by a filter with a share that needs no id', () => {
    const { result } = run(withReceipt(), 'draft_split', {
      filter: { merchant: 'Nasi Kandar' },
      people: ['Ben'],
      shares: [{ method: 'receipt', lines: [{ line: 1, people: ['Ben'] }] }],
    });
    expect(result).toMatchObject({
      billsTotal: 'RM45.90',
      perPerson: [
        { name: 'Me', share: 'RM11.33' },
        { name: 'Ben', share: 'RM34.57' },
      ],
    });
    expect(
      run(withReceipt(), 'draft_split', {
        filter: { period: 'today' },
        people: ['Ben'],
        shares: [{ method: 'evenly' }],
      }).result,
    ).toEqual({ error: 'the split has several bills; give each share the id of its bill' });
  });

  it('refuses a bill that is already split', () => {
    expect(
      run(withReceipt({ splitId: 'split-1' }), 'draft_split', { ids: [id(13)], people: ['Ben'] })
        .result,
    ).toEqual({
      error: 'Nasi Kandar Pelita is already split; the user changes that split on its page',
    });
  });
});
