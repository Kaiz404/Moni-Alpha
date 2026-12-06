import { describe, expect, it } from 'vitest';

import { isConversing, type MoniTurn } from '../conversation';
import { resolveRoute } from '../routing';

const now = new Date('2026-12-06T10:30:00Z');

describe('isConversing', () => {
  it('is on after an answer, a question or an open draft within 30 minutes', () => {
    expect(isConversing([{ at: '2026-12-06T10:29:00Z', kind: 'answer' }], now)).toBe(true);
    expect(isConversing([{ at: '2026-12-06T10:00:00Z', kind: 'question' }], now)).toBe(true);
    expect(isConversing([{ at: '2026-12-06T10:10:00Z', kind: 'open_draft' }], now)).toBe(true);
  });

  it('is off after 30 minutes', () => {
    expect(isConversing([{ at: '2026-12-06T09:59:59Z', kind: 'answer' }], now)).toBe(false);
  });

  it('is off once a capture or Add came after the answer', () => {
    const turns: MoniTurn[] = [
      { at: '2026-12-06T10:20:00Z', kind: 'answer' },
      { at: '2026-12-06T10:25:00Z', kind: 'capture' },
    ];
    expect(isConversing(turns, now)).toBe(false);
  });

  it('is off with no turns, or when the latest is anything else', () => {
    expect(isConversing([], now)).toBe(false);
    expect(
      isConversing(
        [
          { at: '2026-12-06T10:20:00Z', kind: 'open_draft' },
          { at: '2026-12-06T10:25:00Z', kind: 'other' },
        ],
        now,
      ),
    ).toBe(false);
  });

  it('reads only the latest turn', () => {
    const turns: MoniTurn[] = [
      { at: '2026-12-06T10:00:00Z', kind: 'capture' },
      { at: '2026-12-06T10:28:00Z', kind: 'open_draft' },
    ];
    expect(isConversing(turns, now)).toBe(true);
  });
});

describe('resolveRoute in a conversation', () => {
  it('sends every follow-up to Moni', () => {
    for (const text of ["They're Ben and Aisyah", 'make it 4 people', 'leave the Grab out', 'go ahead', 'Ben owes 60, Aisyah 40', 'Aisyah paid 20 already', 'oh and lunch 12'])
      expect([text, resolveRoute(text, false, undefined, true)]).toEqual([text, 'analyze']);
  });

  it('keeps the text rules outside one, and for photos and forced routes inside one', () => {
    expect(resolveRoute('Aisyah paid 20 already', false)).toBe('extract');
    expect(resolveRoute('lunch 12', true, undefined, true)).toBe('extract');
    expect(resolveRoute('lunch 12', false, 'extract', true)).toBe('extract');
  });
});
