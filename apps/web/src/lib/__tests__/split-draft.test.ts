import { receiptDetailsSchema, type ReceiptDetails, type SplitDefinition } from '@repo/types';
import { describe, expect, it } from 'vitest';
import {
  addItem,
  addPerson,
  definitionOf,
  editItem,
  itemsFoot,
  methodLine,
  personKey,
  previewOf,
  recordBlocker,
  removePerson,
  setAmount,
  setMethod,
  splittable,
  tapInTurn,
  hadInTurn,
  startDraft,
  toggleEvenly,
  toggleOnItem,
  withReceipt,
} from '../split-draft';

const BILL = '11111111-1111-4111-8111-111111111111';
const PETROL = '22222222-2222-4222-8222-222222222222';

const RECEIPT: ReceiptDetails = receiptDetailsSchema.parse({
  lines: [
    { name: 'Chilli crab', quantity: null, amountMinor: 7800 },
    { name: 'Butter prawns', quantity: null, amountMinor: 3200 },
    { name: 'Kangkung', quantity: null, amountMinor: 1400 },
    { name: 'Teh tarik', quantity: 3, amountMinor: 1050 },
    { name: 'Tiger', quantity: 2, amountMinor: 2800 },
  ],
  totalMinor: 18640,
  subtotalMinor: 16250,
  taxMinor: 1500,
  serviceChargeMinor: 890,
  discountMinor: null,
  linesMatchTotal: true,
});

function fourAtKedaiLaut(receipt: ReceiptDetails | null = null) {
  let draft = startDraft('MYR', [{ id: BILL, totalMinor: 18640, receipt }]);
  for (const name of ['Aisyah', 'Ben', 'Mei']) draft = addPerson(draft, name);
  return draft;
}

describe('split draft', () => {
  it('splits a bill evenly among everyone added', () => {
    const plan = previewOf(fourAtKedaiLaut());
    expect(plan?.totals).toEqual({ me: 4660, aisyah: 4660, ben: 4660, mei: 4660 });
    expect(plan?.myShareMinor).toBe(4660);
  });

  it('has nothing to record with Me alone', () => {
    const draft = startDraft('MYR', [{ id: BILL, totalMinor: 18640, receipt: null }]);
    expect(previewOf(draft)).toBeNull();
    expect(recordBlocker(draft)).toBe('Add who was there');
  });

  it('starts every receipt item shared by everyone, and tax and service spread by what each had', () => {
    let draft = setMethod(fourAtKedaiLaut(RECEIPT), BILL, 'items');
    expect(draft.bills[0]!.items?.map((item) => item.people)).toEqual([
      ['me', 'aisyah', 'ben', 'mei'],
      ['me', 'aisyah', 'ben', 'mei'],
      ['me', 'aisyah', 'ben', 'mei'],
      ['me', 'aisyah', 'ben', 'mei'],
      ['me', 'aisyah', 'ben', 'mei'],
    ]);
    draft = toggleOnItem(draft, BILL, 1, 'me');
    draft = toggleOnItem(draft, BILL, 1, 'mei');
    draft = toggleOnItem(draft, BILL, 2, 'aisyah');
    draft = toggleOnItem(draft, BILL, 2, 'ben');
    for (const key of ['me', 'aisyah', 'mei']) draft = toggleOnItem(draft, BILL, 4, key);

    expect(itemsFoot(draft.bills[0]!)).toEqual({ extrasMinor: 2390, itemsAddUpMinor: null, receiptSaysMinor: null });
    expect(previewOf(draft)?.totals).toEqual({ me: 3344, aisyah: 4372, ben: 7584, mei: 3340 });
  });

  it('keeps the last person on an item', () => {
    let draft = setMethod(fourAtKedaiLaut(RECEIPT), BILL, 'items');
    for (const key of ['me', 'aisyah', 'ben', 'mei']) draft = toggleOnItem(draft, BILL, 4, key);
    expect(draft.bills[0]!.items?.[4]?.people).toEqual(['mei']);
  });

  it('adds a newcomer only to what everyone shared', () => {
    let draft = setMethod(fourAtKedaiLaut(RECEIPT), BILL, 'items');
    for (const key of ['me', 'aisyah', 'mei']) draft = toggleOnItem(draft, BILL, 4, key);
    draft = addPerson(draft, 'Raj');
    expect(draft.bills[0]!.items?.[0]?.people).toEqual(['me', 'aisyah', 'ben', 'mei', 'raj']);
    expect(draft.bills[0]!.items?.[4]?.people).toEqual(['ben']);
  });

  it('says the receipt total when it differs from what was paid, and what the items add up to when they miss', () => {
    const draft = withReceipt(fourAtKedaiLaut(), BILL, receiptDetailsSchema.parse({ ...RECEIPT, totalMinor: 18000, taxMinor: null, serviceChargeMinor: null }));
    expect(draft.bills[0]!.method).toBe('items');
    expect(itemsFoot(draft.bills[0]!)).toEqual({ extrasMinor: 2390, itemsAddUpMinor: 16250, receiptSaysMinor: 18000 });
  });

  it('takes an edited and an added item into the extras line', () => {
    let draft = setMethod(fourAtKedaiLaut(RECEIPT), BILL, 'items');
    draft = editItem(draft, BILL, 2, 'Kangkung belacan', '15.00');
    draft = addItem(draft, BILL, 'Rice', '6.00');
    expect(draft.bills[0]!.items?.slice(2, 3)).toEqual([{ label: 'Kangkung belacan', amountMinor: 1500, people: ['me', 'aisyah', 'ben', 'mei'] }]);
    expect(itemsFoot(draft.bills[0]!).extrasMinor).toBe(1690);
  });

  it('records amounts only once they add up to the bill', () => {
    let draft = setMethod(fourAtKedaiLaut(), BILL, 'amounts');
    draft = setAmount(draft, BILL, 'me', '40');
    draft = setAmount(draft, BILL, 'aisyah', '60.00');
    draft = setAmount(draft, BILL, 'ben', '36.40');
    draft = setAmount(draft, BILL, 'mei', '40');
    expect(recordBlocker(draft)).toBe('RM10.00 left to split');
    expect(previewOf(draft)).toBeNull();
    draft = setAmount(draft, BILL, 'ben', '46.40');
    expect(recordBlocker(draft)).toBeNull();
    expect(previewOf(draft)?.myShareMinor).toBe(4000);
  });

  it('opens a stored split as it was saved', () => {
    const definition: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'ben', name: 'Ben' },
      ],
      sources: [{ transactionId: BILL, method: 'amounts', amounts: { me: 4000, ben: 14640 } }],
    };
    expect(definitionOf(startDraft('MYR', [{ id: BILL, totalMinor: 18640, receipt: null }], definition))).toEqual(definition);
  });

  it('describes each bill of a split of several in one line', () => {
    let draft = startDraft('MYR', [
      { id: BILL, totalMinor: 48000, receipt: null },
      { id: PETROL, totalMinor: 9640, receipt: null },
    ]);
    draft = addPerson(addPerson(draft, 'Ben'), 'Raj');
    draft = toggleEvenly(draft, PETROL, 'raj');
    expect(draft.bills.map((bill) => methodLine(bill, draft.people))).toEqual(['Evenly, 3 people', 'Evenly, Me and Ben']);
    expect(previewOf(draft)?.totals).toEqual({ me: 20820, ben: 20820, raj: 16000 });
  });

  it('gives a share left with nobody back to everyone when its person goes', () => {
    let draft = startDraft('MYR', [{ id: BILL, totalMinor: 9000, receipt: null }]);
    draft = addPerson(addPerson(draft, 'Ben'), 'Raj');
    draft = toggleEvenly(toggleEvenly(draft, BILL, 'me'), BILL, 'ben');
    draft = removePerson(draft, 'raj');
    expect(draft.bills[0]!.evenly).toEqual(['me', 'ben']);
  });

  it('keys a newcomer by name, never as Me', () => {
    expect(personKey('Ben', ['me', 'ben'])).toBe('ben-2');
    expect(personKey('Me', ['me'])).toBe('me-2');
    expect(personKey('Siew Ling', ['me'])).toBe('siew-ling');
  });

  it('splits only your own unsplit expenses in one currency', () => {
    const row = { userId: 'u1', type: 'expense', currency: 'MYR', debtActivityId: null, analysisExcluded: false, splitId: null };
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
          { ...row, id: 'h' },
        ],
        'u1',
      ),
    ).toEqual(['a', 'h']);
  });

  it("takes everything Ben had in one pass in Ben's turn, then shares one with Aisyah in hers", () => {
    let draft = setMethod(fourAtKedaiLaut(RECEIPT), BILL, 'items');
    draft = tapInTurn(draft, BILL, 4, 'ben');
    draft = tapInTurn(draft, BILL, 1, 'ben');
    draft = tapInTurn(draft, BILL, 1, 'aisyah');
    const people = draft.bills[0]!.items!.map((item) => item.people);
    expect(people[4]).toEqual(['ben']);
    expect(people[1]).toEqual(['aisyah', 'ben']);
    expect(people[0]).toEqual(['me', 'aisyah', 'ben', 'mei']);
    expect([hadInTurn(draft, people[0]!, 'ben'), hadInTurn(draft, people[1]!, 'ben')]).toEqual([false, true]);
    draft = tapInTurn(draft, BILL, 4, 'ben');
    expect(draft.bills[0]!.items![4]!.people).toEqual(['me', 'aisyah', 'ben', 'mei']);
  });
});
