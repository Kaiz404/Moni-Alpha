import { render, screen } from '@testing-library/react-native';

import {
  CaughtUp,
  NothingToReview,
} from '@/components/review/caught-up';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
describe('CaughtUp', () => {
  it('says the counts and no amount a day', async () => {
    await render(
      <CaughtUp
        sentence="1 approved, 0 not mine. RM12.00 now counts in October."
        onCaptureLog={() => {}}
      />,
    );
    expect(
      screen.getByText(
        '1 approved, 0 not mine. RM12.00 now counts in October.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/safe to spend|a day/i)).toBeNull();
  });

  it('leads with the celebrating cat', async () => {
    await render(
      <CaughtUp
        sentence="1 approved."
        onCaptureLog={() => {}}
      />,
    );
    expect(screen.getByLabelText('Moni, celebrate')).toBeTruthy();
  });
});

describe('NothingToReview', () => {
  it('leads with the happy cat', async () => {
    await render(<NothingToReview onCaptureLog={() => {}} />);
    expect(screen.getByText('Nothing to review')).toBeTruthy();
    expect(screen.getByLabelText('Moni, happy')).toBeTruthy();
  });
});
