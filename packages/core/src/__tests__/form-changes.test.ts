import { describe, expect, it } from 'vitest';

import { formChanged } from '../form-changes';

const opened = { name: 'Maybank', type: 'bank', cardStyleId: 'violet-dusk', link: { notificationPackage: null } };

describe('formChanged', () => {
  it('is unchanged when nothing was touched', () => {
    expect(formChanged(opened, { ...opened })).toBe(false);
  });

  it('is changed after a field changes', () => {
    expect(formChanged(opened, { ...opened, name: 'Maybank savings' })).toBe(true);
  });

  it('is unchanged once the field is changed back', () => {
    const typed = { ...opened, name: 'Maybank savings' };
    const back = { ...typed, name: 'Maybank' };
    expect(formChanged(opened, typed)).toBe(true);
    expect(formChanged(opened, back)).toBe(false);
  });

  it('compares nested values and lists by value', () => {
    expect(formChanged(opened, { ...opened, link: { notificationPackage: 'com.maybank2u.life' } })).toBe(true);
    expect(formChanged(opened, { ...opened, link: { notificationPackage: null } })).toBe(false);
    expect(formChanged({ ids: ['a', 'b'] }, { ids: ['a', 'b'] })).toBe(false);
    expect(formChanged({ ids: ['a', 'b'] }, { ids: ['b', 'a'] })).toBe(true);
    expect(formChanged({ ids: ['a'] }, { ids: ['a', 'b'] })).toBe(true);
  });

  it('reads a key set to undefined as a missing one', () => {
    expect(formChanged({ note: undefined }, {})).toBe(false);
    expect(formChanged({ note: '' }, {})).toBe(true);
  });

  it('tells null, zero and the empty string apart', () => {
    expect(formChanged({ due: null }, { due: '' })).toBe(true);
    expect(formChanged({ amount: 0 }, { amount: null })).toBe(true);
    expect(formChanged({ amount: 1250 }, { amount: 1250 })).toBe(false);
  });
});
