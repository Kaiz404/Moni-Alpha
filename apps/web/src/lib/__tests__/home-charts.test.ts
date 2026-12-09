import type { FinanceCategory } from '@repo/core';
import { describe, expect, it } from 'vitest';
import { amountParts, categoryLook, ringArc } from '../home-charts';

const food = { id: 'food', name: 'Food', icon: 'silverware-fork-knife', color: '#FF7F70' } as FinanceCategory;

describe('categoryLook', () => {
  it('draws a category in its own colour', () => {
    expect(categoryLook({ kind: 'category', categoryId: 'food', amountMinor: 2150 }, { food })).toEqual({
      name: 'Food',
      icon: 'silverware-fork-knife',
      color: '#FF7F70',
      fill: '#FF7F70',
    });
  });

  it('draws Other in the Other colour with three dots, and no category as the neutral bubble', () => {
    expect(categoryLook({ kind: 'other', count: 3, amountMinor: 900 }, { food })).toEqual({
      name: 'Other',
      icon: 'dots-horizontal',
      color: 'var(--color-category-other)',
      fill: 'var(--color-category-other)',
    });
    expect(categoryLook({ kind: 'category', categoryId: null, amountMinor: 900 }, { food })).toEqual({
      name: 'No category',
      icon: null,
      color: null,
      fill: 'var(--color-inactive)',
    });
  });
});

describe('amountParts', () => {
  it('splits the unit and the cents from the whole amount', () => {
    expect(amountParts(4670, 'MYR')).toEqual({ unit: 'RM', whole: '46', cents: '.70' });
    expect(amountParts(120470, 'MYR')).toEqual({ unit: 'RM', whole: '1,204', cents: '.70' });
  });

  it('has no cents for a currency with no decimals', () => {
    expect(amountParts(123400, 'JPY')).toEqual({ unit: '¥', whole: '1,234', cents: '' });
  });
});

describe('ringArc', () => {
  it('spaces the four rings 15 apart in the 148 box', () => {
    expect([0, 1, 2, 3].map((index) => ringArc(148, index, 0.5).radius)).toEqual([67.5, 52.5, 37.5, 22.5]);
  });

  it('runs clockwise from 12 o’clock for the share, the long way past half', () => {
    expect(ringArc(148, 0, 0.25).d).toBe('M74,6.5 A67.5,67.5 0 0 1 141.5,74');
    expect(ringArc(148, 0, 0.75).d).toBe('M74,6.5 A67.5,67.5 0 1 1 6.5,74');
  });
});
