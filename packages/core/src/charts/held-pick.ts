/**
 * A chart's pick that outlasts the finger (G3, #284): Home's rings and the Budget ring, phone and web.
 * Landing on a part picks it, sliding moves the pick, and lifting keeps it. A tap clears it on the part
 * already picked, the middle or off the parts; so do `clear` events (a scroll, a touch elsewhere, blur).
 */
export type HeldPick<K> = {
  picked: K | null;
  /**
   * The touch under way: where it landed (null off the parts), whether that was the picked part, whether
   * it slid, and how many of the chart's recognisers are still following it.
   */
  touch: { landed: K | null; again: boolean; slid: boolean; open: number } | null;
};

/** A part key, or null for the middle and off the parts. */
export type PickEvent<K> =
  | { kind: 'down'; at: K | null }
  | { kind: 'move'; at: K | null }
  | { kind: 'up' }
  | { kind: 'clear' };

export const NO_PICK: HeldPick<never> = { picked: null, touch: null };

/** The next pick; the same object when nothing changed. Each recogniser sends its own `down` and `up`. */
export function heldPick<K>(state: HeldPick<K>, event: PickEvent<K>): HeldPick<K> {
  switch (event.kind) {
    case 'down': {
      if (state.touch) return { ...state, touch: { ...state.touch, open: state.touch.open + 1 } };
      const again = event.at !== null && event.at === state.picked;
      return {
        picked: event.at ?? state.picked,
        touch: { landed: event.at, again, slid: false, open: 1 },
      };
    }
    case 'move': {
      const picked = event.at ?? state.picked;
      if (picked === state.picked && (!state.touch || state.touch.slid)) return state;
      return { picked, touch: state.touch && { ...state.touch, slid: true } };
    }
    case 'up': {
      const { touch } = state;
      if (!touch) return state;
      if (touch.open > 1) return { ...state, touch: { ...touch, open: touch.open - 1 } };
      const tapClears = !touch.slid && (touch.landed === null || touch.again);
      return { picked: tapClears ? null : state.picked, touch: null };
    }
    case 'clear':
      return state.picked === null && !state.touch ? state : NO_PICK;
  }
}
