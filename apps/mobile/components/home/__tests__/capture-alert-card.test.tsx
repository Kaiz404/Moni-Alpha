import { fireEvent, render, screen } from '@testing-library/react-native';

import type { CaptureAlertModel } from '@/components/capture-sources/use-capture-alert';

import { CaptureAlertCard } from '../capture-alert-card';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));

const fix = jest.fn();
const dismiss = jest.fn();

beforeEach(() => {
  fix.mockClear();
  dismiss.mockClear();
});

describe('CaptureAlertCard', () => {
  it('shows nothing while capture is healthy', () => {
    render(<CaptureAlertCard model={null} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('says what went quiet, and the fix and the dismissal each do their one thing', () => {
    const model = {
      title: 'Maybank has gone quiet',
      body: 'Usually every day. Nothing for 4 days. Add anything Moni missed.',
      actionLabel: 'Add it',
      dismissLabel: 'Nothing missed',
      fix,
      dismiss,
    } as unknown as CaptureAlertModel;
    render(<CaptureAlertCard model={model} />);

    expect(screen.getByText('Maybank has gone quiet')).toBeTruthy();
    expect(
      screen.getByText('Usually every day. Nothing for 4 days. Add anything Moni missed.'),
    ).toBeTruthy();

    fireEvent.press(screen.getByText('Add it'));
    expect(fix).toHaveBeenCalledTimes(1);
    expect(dismiss).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Nothing missed'));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});
