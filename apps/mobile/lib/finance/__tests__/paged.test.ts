import { act, renderHook } from '@testing-library/react-native';

import { usePageNumber } from '@/lib/finance/paged';

describe('usePageNumber', () => {
  it('goes back to page 1 on a new list, and stays there on return to the old one', async () => {
    const { result, rerender } = await renderHook(({ listKey }) => usePageNumber(listKey), {
      initialProps: { listKey: 'all' },
    });
    await act(() => result.current[1](3));
    expect(result.current[0]).toBe(3);
    await rerender({ listKey: 'grab' });
    expect(result.current[0]).toBe(1);
    await rerender({ listKey: 'all' });
    expect(result.current[0]).toBe(1);
  });
});
