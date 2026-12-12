import { methodLine, splitReducer, startDraft, type SplitAction, type SplitDraft } from '@repo/core';
import { describe, expect, it } from 'vitest';
import { recordBlocker, splittable } from '../split';

const BILL = '11111111-1111-4111-8111-111111111111';
const PETROL = '22222222-2222-4222-8222-222222222222';

const run = (draft: SplitDraft, ...actions: SplitAction[]) => actions.reduce(splitReducer, draft);

describe('split lines', () => {
  it('asks for who was there with Me alone', () => {
    expect(recordBlocker(startDraft('MYR', [{ id: BILL, totalMinor: 18640, receipt: null }]))).toBe('Add who was there');
  });

  it('says what is left to split by amounts, and what is too much', () => {
    const typed = run(
      startDraft('MYR', [{ id: BILL, totalMinor: 18640, receipt: null }]),
      { type: 'people', names: ['Aisyah', 'Ben', 'Mei'] },
      { type: 'method', bill: BILL, method: 'amounts' },
      { type: 'amount', bill: BILL, person: 'me', amountMinor: 4000 },
      { type: 'amount', bill: BILL, person: 'aisyah', amountMinor: 6000 },
      { type: 'amount', bill: BILL, person: 'ben', amountMinor: 3640 },
      { type: 'amount', bill: BILL, person: 'mei', amountMinor: 4000 },
    );
    expect(recordBlocker(typed)).toBe('RM10.00 left to split');
    expect(recordBlocker(splitReducer(typed, { type: 'amount', bill: BILL, person: 'ben', amountMinor: 5640 }))).toBe('RM10.00 too much');
    expect(recordBlocker(splitReducer(typed, { type: 'amount', bill: BILL, person: 'ben', amountMinor: 4640 }))).toBeNull();
  });

  it('asks for the items while Items has none', () => {
    const draft = run(startDraft('MYR', [{ id: BILL, totalMinor: 18640, receipt: null }]), { type: 'addPerson', name: 'Ben' }, { type: 'method', bill: BILL, method: 'items' });
    expect(recordBlocker(draft)).toBe('Add the items');
  });

  it('describes each bill of a split of several in one line', () => {
    const draft = run(
      startDraft('MYR', [
        { id: BILL, totalMinor: 48000, receipt: null },
        { id: PETROL, totalMinor: 9640, receipt: null },
      ]),
      { type: 'addPerson', name: 'Ben' },
      { type: 'addPerson', name: 'Raj' },
      { type: 'toggleEvenly', bill: PETROL, person: 'raj' },
    );
    expect(draft.bills.map((bill) => methodLine(bill, draft))).toEqual(['Evenly, 3 people', 'Evenly, Me and Ben']);
    const alone = run(draft, { type: 'toggleEvenly', bill: PETROL, person: 'ben' }, { type: 'method', bill: BILL, method: 'items' });
    expect(alone.bills.map((bill) => methodLine(bill, alone))).toEqual(['By items', 'Evenly, 1 person']);
  });

  it('splits only your own unsplit expenses in one currency', () => {
    const row = { userId: 'u1', type: 'expense' as const, currency: 'MYR', debtActivityId: null, analysisExcluded: false, balanceCorrection: false, splitId: null };
    expect(
      splittable(
        [
          { ...row, id: 'a' },
          { ...row, id: 'b', type: 'income' },
          { ...row, id: 'c', debtActivityId: 'd1' },
          { ...row, id: 'd', splitId: 's1' },
          { ...row, id: 'e', currency: 'SGD' },
          { ...row, id: 'f', analysisExcluded: true },
          { ...row, id: 'g', userId: 'u2' },
          { ...row, id: 'i', balanceCorrection: true },
          { ...row, id: 'h' },
        ],
        'u1',
      ),
    ).toEqual(['a', 'h']);
  });
});
