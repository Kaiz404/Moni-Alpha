import { describe, expect, it } from 'vitest';

import { heldPick, NO_PICK, type HeldPick, type PickEvent } from '../held-pick';

/** The pick after each event in turn, from nothing picked. */
function picks(events: PickEvent<string>[], from: HeldPick<string> = NO_PICK) {
  const seen: (string | null)[] = [];
  let state = from;
  for (const event of events) {
    state = heldPick(state, event);
    seen.push(state.picked);
  }
  return { seen, state };
}

const held = (picked: string): HeldPick<string> => ({ picked, touch: null });

describe('heldPick', () => {
  it('picks the part a tap lands on and keeps it after the lift', () => {
    expect(picks([{ kind: 'down', at: 'food' }, { kind: 'up' }])).toEqual({
      seen: ['food', 'food'],
      state: { picked: 'food', touch: null },
    });
  });

  it('moves the pick as the finger slides and keeps the last part on the lift', () => {
    expect(
      picks([
        { kind: 'down', at: 'food' },
        { kind: 'move', at: 'fun' },
        { kind: 'move', at: null },
        { kind: 'move', at: 'pets' },
        { kind: 'up' },
      ]).seen,
    ).toEqual(['food', 'fun', 'fun', 'pets', 'pets']);
  });

  it('clears on a tap on the picked part, the middle or off the parts', () => {
    expect(picks([{ kind: 'down', at: 'food' }, { kind: 'up' }], held('food')).seen).toEqual(['food', null]);
    expect(picks([{ kind: 'down', at: null }, { kind: 'up' }], held('food')).seen).toEqual(['food', null]);
  });

  it('moves a held pick to another part a tap lands on', () => {
    expect(picks([{ kind: 'down', at: 'fun' }, { kind: 'up' }], held('food')).seen).toEqual(['fun', 'fun']);
  });

  it('keeps the pick when a slide starts on the picked part and comes back to it', () => {
    expect(
      picks(
        [
          { kind: 'down', at: 'food' },
          { kind: 'move', at: 'fun' },
          { kind: 'move', at: 'food' },
          { kind: 'up' },
        ],
        held('food'),
      ).seen,
    ).toEqual(['food', 'fun', 'food', 'food']);
  });

  it('keeps a slide that never left the picked part', () => {
    expect(
      picks([{ kind: 'down', at: 'food' }, { kind: 'move', at: 'food' }, { kind: 'up' }], held('food')).state,
    ).toEqual({ picked: 'food', touch: null });
  });

  it('judges the tap only when the last of two recognisers lets go', () => {
    const { seen, state } = picks(
      [{ kind: 'down', at: 'food' }, { kind: 'down', at: 'food' }, { kind: 'up' }, { kind: 'move', at: 'fun' }, { kind: 'up' }],
      held('food'),
    );
    expect(seen).toEqual(['food', 'food', 'food', 'fun', 'fun']);
    expect(state).toEqual({ picked: 'fun', touch: null });
  });

  it('clears on a scroll, a touch elsewhere or blur, and the lift after does nothing', () => {
    expect(picks([{ kind: 'down', at: 'fun' }, { kind: 'clear' }, { kind: 'up' }], held('food')).seen).toEqual([
      'fun',
      null,
      null,
    ]);
  });

  it('answers the same state when nothing changed', () => {
    const state = held('food');
    expect(heldPick(state, { kind: 'move', at: 'food' })).toBe(state);
    expect(heldPick(state, { kind: 'up' })).toBe(state);
    expect(heldPick(NO_PICK, { kind: 'clear' })).toBe(NO_PICK);
  });
});
