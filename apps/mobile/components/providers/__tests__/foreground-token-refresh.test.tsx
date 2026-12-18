import { render } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase/client';
import { ForegroundTokenRefresh } from '../foreground-token-refresh';

jest.mock('@/lib/supabase/client', () => ({
  supabase: { auth: { startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() } },
}));

describe('ForegroundTokenRefresh', () => {
  it('refreshes the token only while the app is in the front', async () => {
    let change: (state: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, listener: (state: string) => void) => {
      change = listener;
      return { remove: jest.fn() };
    }) as never);
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });

    await render(<ForegroundTokenRefresh />);
    expect(supabase.auth.startAutoRefresh).toHaveBeenCalledTimes(1);

    change('background');
    expect(supabase.auth.stopAutoRefresh).toHaveBeenCalledTimes(1);

    change('active');
    expect(supabase.auth.startAutoRefresh).toHaveBeenCalledTimes(2);
  });
});
