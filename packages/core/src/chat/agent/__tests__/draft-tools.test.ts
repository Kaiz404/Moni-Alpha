import { describe, expect, it } from 'vitest';

import { agentTool } from '../tools';
import type { ToolOutput } from '../types';
import { CTX, FOOD, GROCERIES, id, TRANSPORT } from './fixture';

function call(name: string, input: unknown): ToolOutput {
  const tool = agentTool(name)!;
  return tool.run(CTX, tool.input.parse(input));
}

describe('draft_split', () => {
  it("splits all of today's expenses with Ben and Raj, leaving the loan to Ben out", () => {
    const { result, draft } = call('draft_split', {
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
        { id: id(13), date: '2026-12-06', merchant: 'Nasi Kandar Pelita', amount: 'RM45.90' },
        { id: id(14), date: '2026-12-06', merchant: 'Grab', amount: 'RM20.00' },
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

  it('takes amounts and items per bill, spreading the rest of an itemised bill by what each had', () => {
    const { result, draft } = call('draft_split', {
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
        shares: [{ id: id(14), method: 'amounts', amounts: [{ person: 'Ben', amount: 12 }] }],
      }),
    ).toEqual({ result: { error: 'the amounts for Grab add up to RM12.00, the bill is RM20.00' } });
    expect(
      call('draft_split', {
        ids: [id(14)],
        people: ['Ben'],
        shares: [{ id: id(14), method: 'evenly', people: ['Chloe'] }],
      }),
    ).toEqual({
      result: { error: 'Chloe is not in people' },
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
    ).toEqual({
      result: { error: 'the rows are in more than one currency; do one currency at a time' },
    });
  });
});

describe('draft_change_category', () => {
  it("drafts moving Grab rides out of Food, with this month's budgets after", () => {
    const { result, draft } = call('draft_change_category', {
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
    const { result, draft } = call('draft_change_category', {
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
