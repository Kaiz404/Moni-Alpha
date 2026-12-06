import type { SplitDefinition } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { readSplitDraftParam, splitDraftParam } from '../draft-param';

const BILL = '6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b';

const definition: SplitDefinition = {
  currency: 'MYR',
  people: [
    { key: 'me', name: 'Me' },
    { key: 'aisyah', name: 'Aisyah' },
    { key: 'zoe', name: 'Zoë 王' },
  ],
  sources: [
    {
      transactionId: BILL,
      method: 'items',
      items: [
        { label: 'Prawns', amountMinor: 4800, people: ['aisyah', 'zoe'] },
        { label: 'Tiger ×2', amountMinor: 3600, people: ['me'] },
      ],
      extrasMinor: 1240,
    },
  ],
};

describe('the split draft param', () => {
  it('reads back the draft it wrote, names outside ASCII included', () => {
    const param = splitDraftParam(definition);
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(readSplitDraftParam(param)).toEqual(definition);
  });

  it('writes base64url without padding', () => {
    const tiny: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'b', name: 'B' },
      ],
      sources: [{ transactionId: BILL, method: 'evenly', people: ['me', 'b'] }],
    };
    expect(splitDraftParam(tiny)).toBe(
      Buffer.from(JSON.stringify(tiny)).toString('base64url'),
    );
  });

  it('reads nothing from a missing, garbled or invalid param', () => {
    expect(readSplitDraftParam(undefined)).toBeNull();
    expect(readSplitDraftParam('not base64!')).toBeNull();
    expect(readSplitDraftParam(Buffer.from('{"currency":"MYR"}').toString('base64url'))).toBeNull();
  });
});
