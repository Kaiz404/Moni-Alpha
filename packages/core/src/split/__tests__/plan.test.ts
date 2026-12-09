import { describe, expect, it } from 'vitest';

import { planSplit } from '../plan';

const people = [
  { key: 'me', name: 'Me' },
  { key: 'aisyah', name: 'Aisyah' },
  { key: 'ben', name: 'Ben' },
  { key: 'mei', name: 'Mei' },
];
const DINNER = '00000000-0000-4000-8000-000000000001';
const HOTEL = '00000000-0000-4000-8000-000000000002';

describe('planSplit', () => {
  it('splits evenly and gives leftover cents to me', () => {
    const plan = planSplit(
      { currency: 'MYR', people, sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'aisyah', 'ben'] }] },
      { [DINNER]: 1000 },
    );
    expect(plan).toEqual({
      perSource: [{ transactionId: DINNER, totalMinor: 1000, shares: { me: 334, aisyah: 333, ben: 333 } }],
      totals: { me: 334, aisyah: 333, ben: 333 },
      myShareMinor: 334,
    });
  });

  it('splits yen in whole yen and gives the leftover yen to me', () => {
    const plan = planSplit(
      { currency: 'JPY', people, sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'aisyah', 'ben'] }] },
      { [DINNER]: 100000 },
    );
    expect(plan).toEqual({
      perSource: [{ transactionId: DINNER, totalMinor: 100000, shares: { me: 33400, aisyah: 33300, ben: 33300 } }],
      totals: { me: 33400, aisyah: 33300, ben: 33300 },
      myShareMinor: 33400,
    });
  });

  it('splits receipt items and spreads tax and service by what each had', () => {
    const plan = planSplit(
      {
        currency: 'MYR',
        people,
        sources: [
          {
            transactionId: DINNER,
            method: 'items',
            extrasMinor: 2390,
            items: [
              { label: 'Chilli crab', amountMinor: 7800, people: ['me', 'aisyah', 'ben', 'mei'] },
              { label: 'Butter prawns', amountMinor: 3200, people: ['aisyah', 'ben'] },
              { label: 'Kangkung', amountMinor: 1400, people: ['me', 'aisyah', 'ben', 'mei'] },
              { label: 'Teh tarik', amountMinor: 1050, people: ['me', 'aisyah', 'ben', 'mei'] },
              { label: 'Tiger', amountMinor: 2800, people: ['ben'] },
            ],
          },
        ],
      },
      { [DINNER]: 18640 },
    );
    expect(plan).toEqual({
      perSource: [{ transactionId: DINNER, totalMinor: 18640, shares: { me: 2943, aisyah: 4774, ben: 7985, mei: 2938 } }],
      totals: { me: 2943, aisyah: 4774, ben: 7985, mei: 2938 },
      myShareMinor: 2943,
    });
  });

  it('takes a discount off by what each had without pushing anyone below zero, to the cent', () => {
    const plan = planSplit(
      {
        currency: 'MYR',
        people,
        sources: [
          {
            transactionId: DINNER,
            method: 'items',
            extrasMinor: -998,
            items: [
              { label: 'Sugar', amountMinor: 1, people: ['me'] },
              { label: 'Ice', amountMinor: 1, people: ['aisyah'] },
              { label: 'Voucher meal', amountMinor: 998, people: ['ben'] },
            ],
          },
        ],
      },
      { [DINNER]: 2 },
    );
    expect(plan).toEqual({
      perSource: [{ transactionId: DINNER, totalMinor: 2, shares: { me: 1, aisyah: 0, ben: 1 } }],
      totals: { me: 1, aisyah: 0, ben: 1 },
      myShareMinor: 1,
    });
  });

  it('refuses a share below zero', () => {
    expect(
      planSplit(
        { currency: 'MYR', people, sources: [{ transactionId: DINNER, method: 'amounts', amounts: { me: 1500, ben: -500 } }] },
        { [DINNER]: 1000 },
      ),
    ).toEqual({ error: "Ben's share would be below zero" });
  });

  it('adds up several bills per person', () => {
    const plan = planSplit(
      {
        currency: 'MYR',
        people: people.slice(0, 3),
        sources: [
          { transactionId: DINNER, method: 'amounts', amounts: { me: 4000, aisyah: 6000 } },
          { transactionId: HOTEL, method: 'evenly', people: ['me', 'aisyah', 'ben'] },
        ],
      },
      { [DINNER]: 10000, [HOTEL]: 48000 },
    );
    expect(plan).toMatchObject({ totals: { me: 20000, aisyah: 22000, ben: 16000 }, myShareMinor: 20000 });
  });

  it('refuses amounts that do not cover the bill', () => {
    expect(
      planSplit(
        { currency: 'MYR', people, sources: [{ transactionId: DINNER, method: 'amounts', amounts: { me: 100, ben: 100 } }] },
        { [DINNER]: 1000 },
      ),
    ).toEqual({ error: 'amounts add up to 200, the bill is 1000' });
  });

  it('refuses someone who is not in the split', () => {
    expect(
      planSplit(
        { currency: 'MYR', people, sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'raj'] }] },
        { [DINNER]: 1000 },
      ),
    ).toEqual({ error: 'raj is not in the split' });
  });

  it('refuses a split without me', () => {
    expect(
      planSplit(
        { currency: 'MYR', people: people.slice(1), sources: [{ transactionId: DINNER, method: 'evenly', people: ['ben'] }] },
        { [DINNER]: 1000 },
      ),
    ).toEqual({ error: 'Me is not in the split' });
  });
});
