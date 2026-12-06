import type { MinorAmount, ReceiptDetails, SplitDefinition } from '@repo/types';
import { describe, expect, it } from 'vitest';

import {
  amountsLeft,
  definitionOf,
  holdersOf,
  itemsFoot,
  personKey,
  previewSplit,
  splitReducer,
  startDraft,
  type SplitAction,
  type SplitDraft,
} from '../draft';

const m = (minor: number) => minor as MinorAmount;

const DINNER = '00000000-0000-4000-8000-000000000001';
const PETROL = '00000000-0000-4000-8000-000000000002';

/** The A2 board's receipt: RM186.40 paid at Kedai Laut. */
const A2: ReceiptDetails = {
  lines: [
    { name: 'Chilli crab', quantity: null, amountMinor: m(7800) },
    { name: 'Butter prawns', quantity: null, amountMinor: m(3200) },
    { name: 'Kangkung', quantity: null, amountMinor: m(1400) },
    { name: 'Teh tarik', quantity: 3, amountMinor: m(1050) },
    { name: 'Tiger', quantity: 2, amountMinor: m(2800) },
  ],
  totalMinor: m(18640),
  subtotalMinor: m(16250),
  taxMinor: m(975),
  serviceChargeMinor: m(1415),
  discountMinor: null,
  linesMatchTotal: true,
};

const run = (draft: SplitDraft, ...actions: SplitAction[]) => actions.reduce(splitReducer, draft);
const fourAtKedaiLaut = (receipt: ReceiptDetails | null = A2) =>
  run(startDraft('MYR', [{ id: DINNER, totalMinor: m(18640), receipt }]), { type: 'people', names: ['Aisyah', 'Ben', 'Mei'] });
const byItems = () => run(fourAtKedaiLaut(), { type: 'method', bill: DINNER, method: 'items' });
const itemPeople = (draft: SplitDraft) => draft.bills[0]!.items!.map((item) => item.people);

describe('the split draft', () => {
  it('splits evenly among everyone and gives the leftover cent to me', () => {
    const preview = previewSplit(fourAtKedaiLaut());
    expect(preview.totals).toEqual({ me: 4660, aisyah: 4660, ben: 4660, mei: 4660 });
    expect(preview.myShareMinor).toBe(4660);
    expect(preview.recordable).toBe(true);
  });

  it("can't record with only me in it", () => {
    expect(previewSplit(startDraft('MYR', [{ id: DINNER, totalMinor: m(1000), receipt: null }])).recordable).toBe(false);
  });

  it('shows what is left to split by amounts and records only at zero', () => {
    const typed = run(
      fourAtKedaiLaut(),
      { type: 'method', bill: DINNER, method: 'amounts' },
      { type: 'amount', bill: DINNER, person: 'me', amountMinor: m(4000) },
      { type: 'amount', bill: DINNER, person: 'aisyah', amountMinor: m(6000) },
      { type: 'amount', bill: DINNER, person: 'ben', amountMinor: m(4640) },
    );
    expect(previewSplit(typed).bills[0]).toEqual({ transactionId: DINNER, shares: { me: 4000, aisyah: 6000, ben: 4640 } });
    expect(amountsLeft(typed.bills[0]!)).toBe(4000);
    expect(previewSplit(typed).recordable).toBe(false);
    const done = splitReducer(typed, { type: 'amount', bill: DINNER, person: 'mei', amountMinor: m(4000) });
    expect(amountsLeft(done.bills[0]!)).toBe(0);
    expect(previewSplit(done).myShareMinor).toBe(4000);
    expect(previewSplit(done).recordable).toBe(true);
    expect(amountsLeft(splitReducer(done, { type: 'amount', bill: DINNER, person: 'mei', amountMinor: m(5000) }).bills[0]!)).toBe(-1000);
  });

  it('starts every A2 item shared by everyone, with tax and service spread by what each had', () => {
    const items = byItems();
    expect(itemPeople(items)).toEqual([null, null, null, null, null]);
    expect(itemsFoot(items.bills[0]!)).toEqual({ extrasMinor: 2390, itemsAddUpMinor: null, receiptSaysMinor: null });
    expect(previewSplit(items).totals).toEqual({ me: 4663, aisyah: 4659, ben: 4659, mei: 4659 });
  });

  it("in Ben's turn makes a shared item his alone, adds him to one already on others, and a second tap takes him off", () => {
    const turns = run(
      byItems(),
      { type: 'turn', person: 'ben' },
      { type: 'tapItem', bill: DINNER, index: 4 },
      { type: 'tapItem', bill: DINNER, index: 1 },
      { type: 'turn', person: 'aisyah' },
      { type: 'tapItem', bill: DINNER, index: 1 },
      { type: 'turn', person: 'aisyah' },
    );
    expect(turns.turn).toBeNull();
    expect(itemPeople(turns)).toEqual([null, ['aisyah', 'ben'], null, null, ['ben']]);
    expect(previewSplit(turns).totals).toEqual({ me: 2943, aisyah: 4774, ben: 7985, mei: 2938 });

    const off = run(turns, { type: 'turn', person: 'ben' }, { type: 'tapItem', bill: DINNER, index: 1 });
    expect(itemPeople(off)[1]).toEqual(['aisyah']);
  });

  it('puts an item back to everyone when a turn takes its last person off', () => {
    const back = run(byItems(), { type: 'turn', person: 'ben' }, { type: 'tapItem', bill: DINNER, index: 4 }, { type: 'tapItem', bill: DINNER, index: 4 });
    expect(itemPeople(back)[4]).toBeNull();
  });

  it('ignores an item tap outside a turn, and ends the turn when the way changes', () => {
    const items = byItems();
    expect(splitReducer(items, { type: 'tapItem', bill: DINNER, index: 0 })).toBe(items);
    expect(run(items, { type: 'turn', person: 'ben' }, { type: 'method', bill: DINNER, method: 'evenly' }).turn).toBeNull();
    expect(run(items, { type: 'turn', person: 'ben' }, { type: 'endTurn' }).turn).toBeNull();
  });

  it('keeps the last person on an item in the face picker', () => {
    const picked = run(
      byItems(),
      ...['me', 'aisyah', 'ben', 'mei'].map((person): SplitAction => ({ type: 'toggleItemPerson', bill: DINNER, index: 4, person })),
    );
    expect(itemPeople(picked)[4]).toEqual(['mei']);
  });

  it('splits the A2 items the way the face picker ticks them', () => {
    const picked = run(
      byItems(),
      { type: 'toggleItemPerson', bill: DINNER, index: 1, person: 'me' },
      { type: 'toggleItemPerson', bill: DINNER, index: 1, person: 'mei' },
      { type: 'toggleItemPerson', bill: DINNER, index: 2, person: 'aisyah' },
      { type: 'toggleItemPerson', bill: DINNER, index: 2, person: 'ben' },
      { type: 'itemPeople', bill: DINNER, index: 4, people: ['ben'] },
    );
    expect(itemPeople(picked)).toEqual([null, ['aisyah', 'ben'], ['me', 'mei'], null, ['ben']]);
    expect(previewSplit(picked).totals).toEqual({ me: 3344, aisyah: 4372, ben: 7584, mei: 3340 });
  });

  it('gives a line like Tiger ×2 to two people from the face picker, and nobody means everyone', () => {
    const tiger = run(byItems(), { type: 'itemPeople', bill: DINNER, index: 4, people: ['mei', 'ben'] });
    const source = definitionOf(tiger)!.sources[0]!;
    expect(source).toMatchObject({ method: 'items', extrasMinor: 2390 });
    expect(source.method === 'items' && source.items[4]).toEqual({ label: 'Tiger', amountMinor: m(2800), people: ['ben', 'mei'] });
    expect(itemPeople(run(tiger, { type: 'itemPeople', bill: DINNER, index: 4, people: [] }))[4]).toBeNull();
  });

  it('takes an edited and an added item into the extras, so the bill still adds up', () => {
    const edited = run(
      byItems(),
      { type: 'editItem', bill: DINNER, index: 2, label: ' Kangkung belacan ', amountMinor: m(1500) },
      { type: 'editItem', bill: DINNER, index: 0, label: '', amountMinor: m(0) },
      { type: 'addItem', bill: DINNER, label: 'Rice', amountMinor: m(600) },
    );
    expect(edited.bills[0]!.items!.map((item) => [item.label, item.amountMinor])).toEqual([
      ['Chilli crab', 1],
      ['Butter prawns', 3200],
      ['Kangkung belacan', 1500],
      ['Teh tarik', 1050],
      ['Tiger', 2800],
      ['Rice', 600],
    ]);
    expect(itemsFoot(edited.bills[0]!)).toEqual({ extrasMinor: 9489, itemsAddUpMinor: 9151, receiptSaysMinor: null });
    expect(previewSplit(edited).recordable).toBe(true);
  });

  it('says the receipt total when it differs from what was paid', () => {
    const draft = run(fourAtKedaiLaut(null), {
      type: 'receipt',
      bill: DINNER,
      receipt: { ...A2, totalMinor: m(18000), taxMinor: null, serviceChargeMinor: null },
    });
    expect(itemsFoot(draft.bills[0]!)).toEqual({ extrasMinor: 2390, itemsAddUpMinor: 16250, receiptSaysMinor: 18000 });
  });

  it("can't record Items before the bill has items, and a read receipt fills them", () => {
    const bare = run(fourAtKedaiLaut(null), { type: 'method', bill: DINNER, method: 'items' });
    expect(definitionOf(bare)).toBeNull();
    expect(previewSplit(bare).recordable).toBe(false);
    const read = splitReducer(bare, { type: 'receipt', bill: DINNER, receipt: A2 });
    expect(read.bills[0]!.items).toHaveLength(5);
    expect(previewSplit(read).recordable).toBe(true);
    expect(splitReducer(read, { type: 'receipt', bill: DINNER, receipt: { ...A2, lines: [] } })).toEqual(read);
  });

  it('keeps the same draft when a receipt changes nothing', () => {
    const bare = run(fourAtKedaiLaut(null), { type: 'method', bill: DINNER, method: 'items' });
    expect(splitReducer(bare, { type: 'receipt', bill: DINNER, receipt: { ...A2, lines: [] } })).toBe(bare);
    const read = splitReducer(bare, { type: 'receipt', bill: DINNER, receipt: A2 });
    expect(splitReducer(read, { type: 'receipt', bill: DINNER, receipt: A2 })).toBe(read);
  });

  it('goes back to Evenly when the last item is removed', () => {
    const one = run(fourAtKedaiLaut(null), { type: 'method', bill: DINNER, method: 'items' }, { type: 'addItem', bill: DINNER, label: '', amountMinor: m(1000) });
    expect(one.bills[0]!.items).toEqual([{ label: 'Item', amountMinor: m(1000), people: null }]);
    const none = splitReducer(one, { type: 'removeItem', bill: DINNER, index: 0 });
    expect([none.bills[0]!.method, none.bills[0]!.items]).toEqual(['evenly', null]);
  });

  it('keeps people’s keys when the names are ticked again, and drops a person from every bill', () => {
    const items = run(byItems(), { type: 'itemPeople', bill: DINNER, index: 1, people: ['aisyah', 'ben'] });
    const fewer = splitReducer(items, { type: 'people', names: ['Ben', 'Mei', 'Raj', 'me', 'raj'] });
    expect(fewer.people).toEqual([
      { key: 'me', name: 'Me' },
      { key: 'ben', name: 'Ben' },
      { key: 'mei', name: 'Mei' },
      { key: 'raj', name: 'Raj' },
    ]);
    expect(itemPeople(fewer)[1]).toEqual(['ben']);
  });

  it('adds a newcomer only to what everyone shared, and leaves a name already there alone', () => {
    const items = run(byItems(), { type: 'itemPeople', bill: DINNER, index: 4, people: ['ben'] }, { type: 'addPerson', name: 'Raj' });
    expect(holdersOf(itemPeople(items)[0]!, items)).toEqual(['me', 'aisyah', 'ben', 'mei', 'raj']);
    expect(itemPeople(items)[4]).toEqual(['ben']);
    expect(splitReducer(items, { type: 'addPerson', name: ' ben ' }).people).toEqual(items.people);
  });

  it('gives a share left with nobody back to everyone when its person goes', () => {
    const draft = run(
      startDraft('MYR', [{ id: DINNER, totalMinor: m(9000), receipt: null }]),
      { type: 'addPerson', name: 'Ben' },
      { type: 'addPerson', name: 'Raj' },
      { type: 'toggleEvenly', bill: DINNER, person: 'me' },
      { type: 'toggleEvenly', bill: DINNER, person: 'ben' },
    );
    expect(draft.bills[0]!.evenly).toEqual(['raj']);
    expect(splitReducer(draft, { type: 'toggleEvenly', bill: DINNER, person: 'raj' }).bills[0]!.evenly).toEqual(['raj']);
    expect(splitReducer(draft, { type: 'removePerson', person: 'raj' }).bills[0]!.evenly).toBeNull();
    expect(splitReducer(draft, { type: 'removePerson', person: 'me' }).people).toEqual(draft.people);
  });

  it('splits several bills, each its own way, and totals per person', () => {
    const trip = run(
      startDraft('MYR', [
        { id: DINNER, totalMinor: m(48000), receipt: null },
        { id: PETROL, totalMinor: m(9640), receipt: null },
      ]),
      { type: 'people', names: ['Ben', 'Raj'] },
      { type: 'toggleEvenly', bill: PETROL, person: 'raj' },
    );
    expect(trip.bills.map((bill) => holdersOf(bill.evenly, trip))).toEqual([
      ['me', 'ben', 'raj'],
      ['me', 'ben'],
    ]);
    expect(previewSplit(trip).totals).toEqual({ me: 20820, ben: 20820, raj: 16000 });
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
            { label: 'Crab', amountMinor: m(10000), people: ['me', 'ben', 'mei'] },
            { label: 'Beer', amountMinor: m(6250), people: ['ben'] },
          ],
        },
        { transactionId: PETROL, method: 'evenly', people: ['me', 'ben'] },
      ],
    };
    const draft = startDraft(
      'MYR',
      [
        { id: DINNER, totalMinor: m(18640), receipt: A2 },
        { id: PETROL, totalMinor: m(9640), receipt: null },
      ],
      definition,
    );
    expect(draft.bills.map((bill) => [bill.method, bill.evenly, bill.items?.map((item) => item.people) ?? null])).toEqual([
      ['items', null, [null, ['ben']]],
      ['evenly', ['me', 'ben'], null],
    ]);
    expect(definitionOf(draft)).toEqual(definition);

    const amounts: SplitDefinition = {
      currency: 'MYR',
      people: [{ key: 'ben', name: 'Ben' }],
      sources: [{ transactionId: DINNER, method: 'amounts', amounts: { me: 4000, ben: 14640 } }],
    };
    expect(definitionOf(startDraft('MYR', [{ id: DINNER, totalMinor: m(18640), receipt: null }], amounts))).toEqual({
      ...amounts,
      people: [{ key: 'me', name: 'Me' }, { key: 'ben', name: 'Ben' }],
    });
  });

  it('keys a newcomer by name, never as Me', () => {
    expect(personKey('Ben', new Set(['me', 'ben']))).toBe('ben-2');
    expect(personKey('Me', new Set(['me']))).toBe('me-2');
    expect(personKey('  Siew Ling! ', new Set(['me']))).toBe('siew-ling');
    expect(personKey('李', new Set())).toBe('person');
  });
});
