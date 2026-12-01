import { describe, expect, it } from 'vitest';

import { suggestedFirst } from '../category-pick';

const list = [{ id: 'food' }, { id: 'transport' }, { id: 'shopping' }, { id: 'travel' }];
const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe('suggestedFirst', () => {
  it('moves the suggestions to the top, best first, and lists each once', () => {
    const { items, suggested } = suggestedFirst(list, ['travel', 'food'], (item) => item.id);
    expect(ids(items)).toEqual(['travel', 'food', 'transport', 'shopping']);
    expect([...suggested]).toEqual(['travel', 'food']);
  });

  it('drops a suggestion the list does not hold, and a repeated one', () => {
    const { items, suggested } = suggestedFirst(list, ['gone', 'shopping', 'shopping'], (item) => item.id);
    expect(ids(items)).toEqual(['shopping', 'food', 'transport', 'travel']);
    expect([...suggested]).toEqual(['shopping']);
  });

  it('keeps the list as it is with no suggestions', () => {
    const { items, suggested } = suggestedFirst(list, [], (item) => item.id);
    expect(ids(items)).toEqual(['food', 'transport', 'shopping', 'travel']);
    expect(suggested.size).toBe(0);
  });
});
