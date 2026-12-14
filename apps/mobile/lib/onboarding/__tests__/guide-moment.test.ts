import { renderHook } from '@testing-library/react-native';
import { act } from 'react';

import {
  celebrateCaught,
  holdsUntilTouch,
  momentText,
  touchedWhileMoment,
  useGuideMoment,
} from '../guide-moment';

jest.mock('@/lib/onboarding/guide-store', () => ({ guide$: { get: jest.fn() } }));
jest.mock('@/lib/mmkv/preferences', () => ({
  preferencesMMKV: { getBoolean: jest.fn(), set: jest.fn() },
}));

describe('guide moments', () => {
  it('names the app a payment was caught from', () => {
    const open = { kind: 'transaction', id: 't1' } as const;
    expect(momentText({ kind: 'caught', id: 1, app: 'MAE', open })).toBe('Caught from MAE');
    expect(momentText({ kind: 'caught', id: 1, app: null, open })).toBe('Caught from your bank');
    expect(momentText({ kind: 'finished', id: 2 })).toBe("You're all set");
  });
});

describe('the caught moment', () => {
  it('holds the bar until the next touch, then leaves a beat later', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() => useGuideMoment());
    const open = { kind: 'transaction' as const, id: 't1' };

    act(() => celebrateCaught('user-a', 'MAE', open));
    act(() => jest.advanceTimersByTime(60_000));
    expect(result.current).toMatchObject({ kind: 'caught', app: 'MAE' });

    act(() => touchedWhileMoment());
    expect(result.current).toMatchObject({ kind: 'caught' });
    act(() => jest.advanceTimersByTime(400));
    expect(result.current).toBeNull();
    jest.useRealTimers();
  });
});

describe('which moments wait for a touch', () => {
  it('holds the first entry and a caught payment, and times the finish', () => {
    expect(holdsUntilTouch({ kind: 'first-entry', id: 1 })).toBe(true);
    expect(
      holdsUntilTouch({ kind: 'caught', id: 2, app: null, open: { kind: 'review', id: 'p1' } }),
    ).toBe(true);
    expect(holdsUntilTouch({ kind: 'finished', id: 3 })).toBe(false);
  });
});
