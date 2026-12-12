import { describe, expect, it } from 'vitest';

import { SIDE_WORDS } from '../debt-words';

describe('debt words', () => {
  it('turns the sentence around with who owes whom', () => {
    expect(SIDE_WORDS.owed_to_me.writeOffBody('Aina')).toBe("Aina won't owe you anything. No money moves, and this history stays.");
    expect(SIDE_WORDS.i_owe.writeOffBody('Aina')).toBe("You won't owe Aina anything. No money moves, and this history stays.");
  });
});
