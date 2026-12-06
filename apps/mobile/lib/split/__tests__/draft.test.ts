import type { ReceiptDetails, SplitDefinition } from '@repo/types';

import {
  definitionOf,
  draftFromDefinition,
  freshDraft,
  methodLine,
  previewSplit,
  splitReducer,
  type SplitAction,
  type SplitDraft,
} from '../draft';
import { readSplitDraftParam as decodeSplitDraft, splitDraftParam as encodeSplitDraft } from '@repo/core';

const DINNER = '00000000-0000-4000-8000-000000000001';
const PETROL = '00000000-0000-4000-8000-000000000002';

const receipt: ReceiptDetails = {
  lines: [
    { name: 'Chilli crab', quantity: null, amountMinor: 7800 },
    { name: 'Butter prawns', quantity: null, amountMinor: 3200 },
    { name: 'Kangkung', quantity: null, amountMinor: 1400 },
    { name: 'Teh tarik', quantity: 3, amountMinor: 1050 },
    { name: 'Tiger', quantity: 2, amountMinor: 2800 },
  ],
  totalMinor: 18640,
  subtotalMinor: 16250,
  taxMinor: 975,
  serviceChargeMinor: 1415,
  discountMinor: null,
  linesMatchTotal: true,
};

const run = (draft: SplitDraft, ...actions: SplitAction[]) => actions.reduce(splitReducer, draft);
const dinner = () => run(freshDraft('MYR', [{ id: DINNER, amountMinor: 18640, receipt }]), { type: 'people', names: ['Aisyah', 'Ben', 'Mei'] });

describe('the split draft', () => {
  it('splits evenly among everyone and gives the leftover cent to me', () => {
    const preview = previewSplit(dinner());
    expect(preview.totals).toEqual({ me: 4660, aisyah: 4660, ben: 4660, mei: 4660 });
    expect(preview.myShareMinor).toBe(4660);
    expect(preview.recordable).toBe(true);
  });

  it("can't record with only me in it", () => {
    expect(previewSplit(freshDraft('MYR', [{ id: DINNER, amountMinor: 1000, receipt: null }])).recordable).toBe(false);
  });

  it('shows what is left to split by amounts and records only at zero', () => {
    const typed = run(
      dinner(),
      { type: 'method', bill: DINNER, method: 'amounts' },
      { type: 'amount', bill: DINNER, person: 'me', amountMinor: 4000 },
      { type: 'amount', bill: DINNER, person: 'aisyah', amountMinor: 6000 },
      { type: 'amount', bill: DINNER, person: 'ben', amountMinor: 4640 },
    );
    expect(previewSplit(typed).bills[0]).toEqual({ transactionId: DINNER, shares: { me: 4000, aisyah: 6000, ben: 4640 }, leftMinor: 4000 });
    expect(previewSplit(typed).recordable).toBe(false);
    const done = splitReducer(typed, { type: 'amount', bill: DINNER, person: 'mei', amountMinor: 4000 });
    expect(previewSplit(done).bills[0]!.leftMinor).toBe(0);
    expect(previewSplit(done).myShareMinor).toBe(4000);
    expect(previewSplit(done).recordable).toBe(true);
  });

  it('starts every item shared by everyone, and takes the tap of a face first as that person’s turn', () => {
    const items = run(dinner(), { type: 'method', bill: DINNER, method: 'items' });
    expect(previewSplit(items).totals).toEqual({ me: 4663, aisyah: 4659, ben: 4659, mei: 4659 });

    const bens = run(
      items,
      { type: 'turn', person: 'ben' },
      { type: 'tapItem', bill: DINNER, index: 4 },
      { type: 'tapItem', bill: DINNER, index: 1 },
      { type: 'turn', person: 'aisyah' },
      { type: 'tapItem', bill: DINNER, index: 1 },
      { type: 'turn', person: 'aisyah' },
    );
    expect(bens.turn).toBeNull();
    expect(bens.bills[0]!.items!.map((item) => item.people)).toEqual([null, ['aisyah', 'ben'], null, null, ['ben']]);
    expect(previewSplit(bens).totals).toEqual({ me: 2943, aisyah: 4774, ben: 7985, mei: 2938 });
  });

  it('puts an item back to everyone when its turn unticks the last person', () => {
    const back = run(
      dinner(),
      { type: 'method', bill: DINNER, method: 'items' },
      { type: 'turn', person: 'ben' },
      { type: 'tapItem', bill: DINNER, index: 4 },
      { type: 'tapItem', bill: DINNER, index: 4 },
    );
    expect(back.bills[0]!.items![4]!.people).toBeNull();
  });

  it('gives a line like Tiger ×2 to two people, one each, from the face picker', () => {
    const tiger = run(
      dinner(),
      { type: 'method', bill: DINNER, method: 'items' },
      { type: 'itemPeople', bill: DINNER, index: 4, people: ['ben', 'mei'] },
    );
    const definition = definitionOf(tiger)!;
    expect(definition.sources[0]).toMatchObject({ method: 'items', extrasMinor: 2390 });
    expect(definition.sources[0]!.method === 'items' && definition.sources[0]!.items[4]).toEqual({ label: 'Tiger', amountMinor: 2800, people: ['ben', 'mei'] });
  });

  it('spreads an item edit into the extras, so the bill still adds up', () => {
    const edited = run(
      dinner(),
      { type: 'method', bill: DINNER, method: 'items' },
      { type: 'editItem', bill: DINNER, index: 0, label: 'Chilli crab', amountMinor: 6100 },
      { type: 'addItem', bill: DINNER, label: 'Rice', amountMinor: 1700 },
    );
    const source = definitionOf(edited)!.sources[0]!;
    expect(source.method === 'items' && [source.items.length, source.extrasMinor]).toEqual([6, 2390]);
    expect(previewSplit(edited).recordable).toBe(true);
  });

  it("can't record Items before the bill has a receipt", () => {
    const bare = run(freshDraft('MYR', [{ id: DINNER, amountMinor: 18640, receipt: null }]), { type: 'people', names: ['Ben'] }, { type: 'method', bill: DINNER, method: 'items' });
    expect(definitionOf(bare)).toBeNull();
    expect(previewSplit(bare).recordable).toBe(false);
    const read = splitReducer(bare, { type: 'receipt', bill: DINNER, receipt });
    expect(read.bills[0]!.items).toHaveLength(5);
    expect(previewSplit(read).recordable).toBe(true);
  });

  it('keeps people’s keys when the names are ticked again, and drops a person from every bill', () => {
    const items = run(dinner(), { type: 'method', bill: DINNER, method: 'items' }, { type: 'itemPeople', bill: DINNER, index: 1, people: ['aisyah', 'ben'] });
    const fewer = splitReducer(items, { type: 'people', names: ['Ben', 'Mei', 'Raj', 'me', 'raj'] });
    expect(fewer.people).toEqual([
      { key: 'me', name: 'Me' },
      { key: 'ben', name: 'Ben' },
      { key: 'mei', name: 'Mei' },
      { key: 'raj', name: 'Raj' },
    ]);
    expect(fewer.bills[0]!.items![1]!.people).toEqual(['ben']);
  });

  it('splits several bills, each its own way, and totals per person', () => {
    const trip = run(
      freshDraft('MYR', [
        { id: DINNER, amountMinor: 48000, receipt: null },
        { id: PETROL, amountMinor: 9640, receipt: null },
      ]),
      { type: 'people', names: ['Ben', 'Raj'] },
      { type: 'toggleEvenly', bill: PETROL, person: 'raj' },
    );
    const preview = previewSplit(trip);
    expect(preview.totals).toEqual({ me: 16000 + 4820, ben: 16000 + 4820, raj: 16000 });
    expect(methodLine(trip.bills[0]!, trip)).toBe('Evenly, 3 people');
    expect(methodLine(trip.bills[1]!, trip)).toBe('Evenly, Me and Ben');
  });

  it('opens a stored split as it was saved', () => {
    const definition: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'ben', name: 'Ben' },
        { key: 'mei', name: 'Mei' },
      ],
      sources: [
        {
          transactionId: DINNER,
          method: 'items',
          extrasMinor: 2390,
          items: [
            { label: 'Crab', amountMinor: 10000, people: ['me', 'ben', 'mei'] },
            { label: 'Beer', amountMinor: 6250, people: ['ben'] },
          ],
        },
        { transactionId: PETROL, method: 'evenly', people: ['me', 'ben'] },
      ],
    };
    const draft = draftFromDefinition(definition, [
      { id: DINNER, amountMinor: 18640, receipt },
      { id: PETROL, amountMinor: 9640, receipt: null },
    ]);
    expect(draft.bills.map((bill) => [bill.method, bill.leftOut, bill.items?.map((item) => item.people) ?? null])).toEqual([
      ['items', [], [null, ['ben']]],
      ['evenly', ['mei'], null],
    ]);
    expect(definitionOf(draft)).toEqual(definition);
  });

  it('reads a draft from the chat in the link, and refuses one that is not a split', () => {
    const definition: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'aisyah', name: 'Aisyah Ñ' },
      ],
      sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'aisyah'] }],
    };
    const param = encodeSplitDraft(definition);
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSplitDraft(param)).toEqual(definition);
    expect(decodeSplitDraft('eyJhIjoxfQ')).toBeNull();
    expect(decodeSplitDraft('not base64!')).toBeNull();
    expect(decodeSplitDraft(undefined)).toBeNull();
  });
});
