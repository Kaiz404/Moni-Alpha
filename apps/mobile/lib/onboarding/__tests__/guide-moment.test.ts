import { renderHook } from '@testing-library/react-native';
import { act } from 'react';

import { celebrateCaught, momentText, touchedWhileMoment, useGuideMoment } from '../guide-moment';

jest.mock('@/lib/onboarding/guide-store', () => ({ guide$: { get: jest.fn() } }));
jest.mock('@/lib/mmkv/preferences', () => ({ preferencesMMKV: { getBoolean: jest.fn(), set: jest.fn() } }));

describe('guide moments', () => {
  it('names the app a payment was caught from', () => {
    const open = { kind: 'transaction', id: 't1' } as const;
    expect(momentText({ kind: 'caught', id: 1, app: 'MAE', open })).toBe('Moni caught this from MAE');
    expect(momentText({ kind: 'caught', id: 1, app: null, open })).toBe('Moni caught this from your bank');
    expect(momentText({ kind: 'finished', id: 2 })).toBe("You're all set");
  });
});

describe('the caught moment', () => {
  it('holds the bar until the next touch, then leaves a beat later', () => {
    jest.useFakeTimers();
    const { result } = renderHook(() => useGuideMoment());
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
