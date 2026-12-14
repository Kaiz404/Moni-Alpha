import { observable } from '@legendapp/state';
import { updateProfilePreferences } from '@repo/data';
import {
  userPreferencesSchema,
  type UserPreferences,
} from '@repo/types';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { SoundsRow } from '@/components/profile/sounds-row';

const mockPreferences$ = observable<UserPreferences | null>(null);

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
}));
jest.mock('@/lib/store', () => ({
  get profilePreferences$() {
    return mockPreferences$;
  },
}));
jest.mock('@/lib/supabase/client', () => ({ supabase: {} }));
jest.mock('@repo/data', () => ({
  updateProfilePreferences: jest.fn(),
}));

const sounds = () => screen.getByRole('switch', { name: 'Sounds' });

beforeEach(() => mockPreferences$.set(null));

it('is on for an account that never touched it', async () => {
  await render(<SoundsRow />);
  expect(sounds().props.accessibilityState.checked).toBe(true);
});

it('turns off at once and saves sounds_on false to the profile', async () => {
  jest
    .mocked(updateProfilePreferences)
    .mockResolvedValue(
      userPreferencesSchema.parse({ sounds_on: false }),
    );
  await render(<SoundsRow />);

  await act(async () => await fireEvent.press(sounds()));

  expect(
    jest.mocked(updateProfilePreferences).mock.calls[0]?.[1],
  ).toEqual({ sounds_on: false });
  expect(mockPreferences$.peek()?.sounds_on).toBe(false);
  expect(sounds().props.accessibilityState.checked).toBe(false);
});

it('goes back on when the save fails', async () => {
  jest
    .mocked(updateProfilePreferences)
    .mockRejectedValue(new Error('offline'));
  await render(<SoundsRow />);

  await act(async () => await fireEvent.press(sounds()));

  expect(sounds().props.accessibilityState.checked).toBe(true);
});
