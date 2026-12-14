import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import ChatHistoryScreen from '@/app/chat/history';
import {
  appendMessage,
  deleteThread,
  listThreads,
} from '@/lib/ai/chat/messages';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

describe('Past days', () => {
  it('lists a day with its message count, the latest words and an open draft pill', async () => {
    const day = new Date(2026, 9, 13, 9, 0);
    appendMessage({
      id: 'u1',
      role: 'user',
      kind: 'user_text',
      content: 'Is Netflix covered?',
      createdAt: day.toISOString(),
    });
    appendMessage({
      id: 'd1',
      role: 'assistant',
      kind: 'assistant_draft',
      proposalId: 'gone',
      createdAt: new Date(2026, 9, 13, 9, 1).toISOString(),
    });
    await render(<ChatHistoryScreen />);
    expect(screen.getByText('2 messages')).toBeTruthy();
    expect(screen.getByText('1 draft')).toBeTruthy();
    expect(screen.getByText('Is Netflix covered?')).toBeTruthy();
  });

  it('shows the sleepy cat before any day, and the thinking cat with Clear search when nothing matches', async () => {
    for (const thread of listThreads()) deleteThread(thread.day);
    await render(<ChatHistoryScreen />);
    expect(screen.getByText('No past days yet')).toBeTruthy();
    expect(screen.getByLabelText('Moni, sleepy')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Search past days'),
      'netflix',
    );
    expect(screen.getByText('No days match')).toBeTruthy();
    expect(screen.getByLabelText('Moni, thinking')).toBeTruthy();

    await fireEvent.press(screen.getByText('Clear search'));
    expect(screen.getByLabelText('Moni, sleepy')).toBeTruthy();
  });
});
