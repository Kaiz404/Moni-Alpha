import { rowLookups, withMerchantNames } from '../named-rows';

describe('withMerchantNames', () => {
  it("shows a renamed merchant under the user's name and passes other rows through", () => {
    const blank = { id: 'b', merchant: null };
    const rows = withMerchantNames(
      [{ id: 'a', merchant: 'GRAB*FOOD 123' }, blank, { id: 'c', merchant: 'Tesco' }],
      [{ rawKey: 'grab food', displayName: 'Grab' }],
    );
    expect(rows).toEqual([
      { id: 'a', merchant: 'Grab' },
      { id: 'b', merchant: null },
      { id: 'c', merchant: 'Tesco' },
    ]);
    expect(rows[1]).toBe(blank);
  });
});

describe('rowLookups', () => {
  it('keys categories by id and shortens wallet names', () => {
    const food = { id: 'food', name: 'Food', icon: 'food', color: 'mint' };
    expect(rowLookups([food], [{ id: 'w1', name: 'Maybank Savings' }])).toEqual({
      categoriesById: { food },
      walletNames: { w1: 'Maybank' },
    });
  });
});
