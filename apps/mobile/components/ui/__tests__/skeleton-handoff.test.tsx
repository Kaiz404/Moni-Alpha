import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { HANDOFF_FADE_MS, SkeletonHandoff } from '@/components/ui/skeleton';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
}));

function Home({ loading, fades }: { loading: boolean; fades: boolean }) {
  return (
    <SkeletonHandoff
      loading={loading}
      fades={fades}
      skeleton={<Text>skeleton</Text>}
    >
      <Text>home</Text>
    </SkeletonHandoff>
  );
}

describe('SkeletonHandoff', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('keeps the skeleton under the content until the content has faded in', () => {
    const { rerender } = render(<Home loading fades />);
    expect(screen.queryByText('skeleton')).not.toBeNull();
    expect(screen.queryByText('home')).toBeNull();

    rerender(<Home loading={false} fades />);
    expect(screen.queryByText('skeleton')).not.toBeNull();
    expect(screen.queryByText('home')).not.toBeNull();

    act(() => jest.advanceTimersByTime(HANDOFF_FADE_MS + 50));
    expect(screen.queryByText('skeleton')).toBeNull();
    expect(screen.queryByText('home')).not.toBeNull();
  });

  it('swaps straight to the content when nothing fades, as under the splash veil', () => {
    const { rerender } = render(<Home loading fades={false} />);
    rerender(<Home loading={false} fades={false} />);

    expect(screen.queryByText('skeleton')).toBeNull();
    expect(screen.queryByText('home')).not.toBeNull();
  });

  it('never draws a skeleton under content that was ready from the start', () => {
    render(<Home loading={false} fades />);

    expect(screen.queryByText('skeleton')).toBeNull();
    expect(screen.queryByText('home')).not.toBeNull();
  });

  it('brings the skeleton back when the content goes back to loading', () => {
    const { rerender } = render(<Home loading={false} fades />);
    rerender(<Home loading fades />);

    expect(screen.queryByText('skeleton')).not.toBeNull();
    expect(screen.queryByText('home')).toBeNull();
  });
});
