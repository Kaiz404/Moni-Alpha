import type { FinanceTransaction } from '@repo/core';
import type { CurrencyCode, MinorAmount, SplitDefinition } from '@repo/types';

import { billsLine, recordedLine, splitCardView } from '@/lib/ai/chat/split-card';

const MYR = 'MYR' as CurrencyCode;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function bill(n: number, merchant: string, amount: number, metadata: Record<string, unknown> = {}): FinanceTransaction {
  return {
    id: id(n),
    userId: 'u1',
    walletId: 'w',
    amountMinor: Math.round(amount * 100) as MinorAmount,
    currency: MYR,
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId: 'c-food',
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant,
    notes: null,
    transactionDate: '2026-12-06T04:00:00.000Z',
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    placeId: null,
    placeCoordsAt: null,
    autoAdded: false,
    balanceCorrection: false,
    receiptImageUrl: null,
    splitId: null,
    myShareMinor: null,
    metadata,
    createdAt: '2026-12-06T04:00:00.000Z',
    updatedAt: '2026-12-06T04:00:00.000Z',
  };
}

const PEOPLE = [
  { key: 'me', name: 'Me' },
  { key: 'aisyah', name: 'Aisyah' },
  { key: 'ben', name: 'Ben' },
];

describe('the split card', () => {
  it('lists what each person had on an itemised bill, and says the extras are shared (B2)', () => {
    const kedai = bill(1, 'Kedai Laut', 100);
    const definition: SplitDefinition = {
      currency: MYR,
      people: PEOPLE,
      sources: [
        {
          transactionId: kedai.id,
          method: 'items',
          items: [
            { label: 'Prawns', amountMinor: 3000, people: ['aisyah', 'ben'] },
            { label: '2 beers', amountMinor: 2000, people: ['ben'] },
            { label: 'Shared dishes', amountMinor: 4000, people: ['me', 'aisyah', 'ben'] },
          ],
          extrasMinor: 1000,
        },
      ],
    };

    const view = splitCardView(definition, { [kedai.id]: kedai }, [], { me: 1481, aisyah: 3000 });

    expect(view).toMatchObject({ title: 'Kedai Laut', totalMinor: 10000, grid: null, extras: true });
    expect(view!.people).toEqual([
      { key: 'me', name: 'Me', amountMinor: 1483, beforeMinor: 1481, had: 'Shared dishes' },
      { key: 'aisyah', name: 'Aisyah', amountMinor: 3147, beforeMinor: 3000, had: 'Prawns, Shared dishes' },
      { key: 'ben', name: 'Ben', amountMinor: 5370, beforeMinor: null, had: 'Prawns, 2 beers, Shared dishes' },
    ]);
    expect(recordedLine(view!, 'Food & Dining')).toBe('Food & Dining now counts your RM14.83. Aisyah and Ben are in Debts.');
  });

  it('nets several bills per person, with each bill as a row of the grid (C3)', () => {
    const room = bill(1, 'Airbnb Georgetown', 480);
    const petrol = bill(2, 'Petron', 96.4);
    const definition: SplitDefinition = {
      currency: MYR,
      people: PEOPLE.filter((person) => person.key !== 'aisyah'),
      sources: [
        { transactionId: room.id, method: 'evenly', people: ['me', 'ben'] },
        { transactionId: petrol.id, method: 'amounts', amounts: { me: 9640, ben: 0 } },
      ],
    };

    const view = splitCardView(definition, { [room.id]: room, [petrol.id]: petrol }, []);

    expect(view!.title).toBe('2 bills');
    expect(view!.people.map(({ name, amountMinor, had }) => ({ name, amountMinor, had }))).toEqual([
      { name: 'Me', amountMinor: 33640, had: 'Airbnb Georgetown, Petron' },
      { name: 'Ben', amountMinor: 24000, had: 'Airbnb Georgetown' },
    ]);
    expect(view!.grid!.map((row) => [row.bill.name, row.shares])).toEqual([
      ['Airbnb Georgetown', [24000, 24000]],
      ['Petron', [9640, null]],
    ]);
  });

  it('draws nothing once a bill is gone', () => {
    const definition: SplitDefinition = {
      currency: MYR,
      people: PEOPLE,
      sources: [{ transactionId: id(9), method: 'evenly', people: ['me', 'ben'] }],
    };
    expect(splitCardView(definition, {}, [])).toBeNull();
  });

  it('writes the bills line with merchant names as the user named them', () => {
    const kedai = bill(1, 'KEDAI LAUT SDN BHD', 186.4);
    expect(
      billsLine([kedai.id, id(9)], { [kedai.id]: kedai }, [{ rawKey: 'kedai laut sdn bhd', displayName: 'Kedai Laut' }]),
    ).toBe(`Bills: ${kedai.id} (Kedai Laut, RM186.40)`);
  });
});
