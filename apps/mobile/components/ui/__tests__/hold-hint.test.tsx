import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { HoldHint, HoldMenu, type HoldAnchor } from '@/components/ui/hold-menu';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 48, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
}));

const anchor: HoldAnchor = {
  x: 120,
  y: 300,
  frame: { x: 20, y: 280, width: 350, height: 66 },
};

function Screen({ held }: { held: HoldAnchor | null }) {
  return (
    <>
      <HoldHint screen="budget" />
      <HoldMenu
        screen="budget"
        anchor={held}
        liftedRow={<Text>Mamak Ali</Text>}
        rowTitle="Mamak Ali"
        onAction={() => {}}
        onClose={() => {}}
      />
    </>
  );
}

describe('the hold hint', () => {
  it('stays while the first hold menu is open and leaves once it closes', () => {
    render(<Screen held={null} />);
    expect(screen.getByText('Hold a row for quick actions')).toBeTruthy();
    screen.rerender(<Screen held={anchor} />);
    expect(screen.getByText('Hold a row for quick actions')).toBeTruthy();
    screen.rerender(<Screen held={null} />);
    expect(screen.queryByText('Hold a row for quick actions')).toBeNull();
  });
});
