import { describe, expect, it } from 'vitest';
import { minorToNumber, type MinorAmount } from '@repo/types';
import { correctBalance } from '../balance-correction';

const minor = (value: number) => value as MinorAmount;

describe('correctBalance', () => {
  it('writes an expense of the difference when the real balance is lower', () => {
    const correction = correctBalance(minor(6360), minor(6000));
    expect(correction).toEqual({
      type: 'expense',
      amountMinor: 360,
      description: 'Balance correction',
      categoryId: null,
      merchant: null,
      analysisExcluded: true,
      metadata: { kind: 'balance_correction' },
    });
    expect(minorToNumber(correction!.amountMinor)).toBe(3.6);
  });

  it('writes an income of the difference when the real balance is higher', () => {
    const correction = correctBalance(minor(6360), minor(7000));
    expect(correction).toMatchObject({
      type: 'income',
      analysisExcluded: true,
      metadata: { kind: 'balance_correction' },
    });
    expect(minorToNumber(correction!.amountMinor)).toBe(6.4);
  });

  it('writes nothing when the balance is already right', () => {
    expect(correctBalance(minor(6360), minor(6360))).toBeNull();
  });

  it('corrects across zero for a card that is owed money', () => {
    expect(correctBalance(minor(2000), minor(-1550))).toMatchObject({
      type: 'expense',
      amountMinor: 3550,
    });
  });
});
