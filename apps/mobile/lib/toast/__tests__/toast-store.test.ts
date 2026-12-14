import { act, renderHook } from '@testing-library/react-native';

import { dismissToast, showToast, TOAST_MS, undoToast, useToast } from '@/lib/toast/toast-store';

describe('toast store', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(async () => {
    await act(() => dismissToast());
    jest.useRealTimers();
  });

  it('holds one toast: a second replaces the first and commits it', async () => {
    const { result } = await renderHook(() => useToast());
    const firstCommit = jest.fn();
    await act(() => showToast({ text: 'Amount saved', commit: firstCommit }));
    await act(() => showToast({ text: 'Deleted Shell −RM30.40', tone: 'removed' }));

    expect(result.current?.text).toBe('Deleted Shell −RM30.40');
    expect(result.current?.tone).toBe('removed');
    expect(firstCommit).toHaveBeenCalledTimes(1);
  });

  it('runs undo once on Undo, and never commits that toast', async () => {
    const { result } = await renderHook(() => useToast());
    const undo = jest.fn();
    const commit = jest.fn();
    await act(() => showToast({ text: 'Deleted', undo, commit }));
    await act(() => undoToast());
    await act(() => undoToast());
    await act(() => jest.advanceTimersByTime(TOAST_MS));

    expect(undo).toHaveBeenCalledTimes(1);
    expect(commit).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });

  it('commits and leaves after 5 s', async () => {
    const { result } = await renderHook(() => useToast());
    const commit = jest.fn();
    await act(() => showToast({ text: 'Deleted', undo: () => {}, commit }));
    await act(() => jest.advanceTimersByTime(TOAST_MS - 1));
    expect(result.current?.text).toBe('Deleted');
    await act(() => jest.advanceTimersByTime(1));

    expect(commit).toHaveBeenCalledTimes(1);
    expect(result.current).toBeNull();
  });

  it("holds every Undo for the flow-run build's time when it sets one", () => {
    const before = process.env.EXPO_PUBLIC_E2E_TOAST_MS;
    process.env.EXPO_PUBLIC_E2E_TOAST_MS = '15000';
    try {
      jest.isolateModules(() => {
        const store =
          require('@/lib/toast/toast-store') as typeof import('@/lib/toast/toast-store');
        expect(store.TOAST_MS).toBe(15000);
        expect(store.undoWindowMs(6000)).toBe(15000);
      });
    } finally {
      process.env.EXPO_PUBLIC_E2E_TOAST_MS = before;
    }
  });
});
