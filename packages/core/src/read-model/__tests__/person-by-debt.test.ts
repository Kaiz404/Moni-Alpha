import { describe, expect, it } from 'vitest';

import { personByDebt } from '../splits';

const owing = [
  { key: 'ben', name: 'Ben' },
  { key: 'aisyah', name: 'Aisyah' },
];

describe('personByDebt', () => {
  it('pairs each debt with the person of its name', () => {
    const pairs = personByDebt(owing, [
      { id: 'd-aisyah', counterpartyName: ' aisyah ' },
      { id: 'd-ben', counterpartyName: 'Ben' },
    ]);
    expect([...pairs]).toEqual([
      ['d-aisyah', 'aisyah'],
      ['d-ben', 'ben'],
    ]);
  });

  it('gives a debt renamed on Debts to whoever is left', () => {
    const pairs = personByDebt(owing, [
      { id: 'd-benjamin', counterpartyName: 'Benjamin' },
      { id: 'd-aisyah', counterpartyName: 'Aisyah' },
    ]);
    expect(pairs.get('d-benjamin')).toBe('ben');
    expect(pairs.get('d-aisyah')).toBe('aisyah');
  });
});
