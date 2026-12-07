import { renderHook } from '@testing-library/react-native';
import { act } from 'react';

import { celebrateCaught, momentFor, momentText, touchedWhileMoment, useGuideMoment } from '../guide-moment';

jest.mock('@/lib/onboarding/guide-store', () => ({ guide$: { get: jest.fn() } }));
jest.mock('@/lib/mmkv/preferences', () => ({ preferencesMMKV: { getBoolean: jest.fn(), set: jest.fn() } }));

describe('guide moments', () => {
  it('celebrates the first entry once the guide moves past it', () => {
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'alerts' })).toBe('first-entry');
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'tour_activity' })).toBe('first-entry');
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'first_entry' })).toBe(null);
  });

  it('celebrates the end only when Done leads to finishing', () => {
    expect(momentFor({ kind: 'step', step: 'tour_ask_moni' }, { kind: 'finishing' })).toBe('finished');
    expect(momentFor({ kind: 'step', step: 'tour_ask_moni' }, { kind: 'off' })).toBe(null);
  });

  it('says nothing when the guide loads, resumes or signs out', () => {
    expect(momentFor({ kind: 'off' }, { kind: 'step', step: 'alerts' })).toBe(null);
    expect(momentFor(undefined, { kind: 'step', step: 'tour_budget' })).toBe(null);
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'off' })).toBe(null);
  });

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
