import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { router } from 'expo-router';

import ChatHistoryScreen from '@/app/chat/history';
import {
  appendMessage,
  deleteChat,
  listChats,
} from '@/lib/ai/chat/messages';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn() },
}));
const mockToast = jest.fn();
jest.mock('@/lib/toast/toast-store', () => ({ showToast: (toast: unknown) => mockToast(toast) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

describe('Past days', () => {
  it('lists each chat under its day, titled by its first question, with its count, latest words and an open draft pill', async () => {
    const day = new Date(2026, 9, 13, 9, 0);
    appendMessage('c1', {
      id: 'u1',
      role: 'user',
      kind: 'user_text',
      content: 'Is Netflix covered?',
      createdAt: day.toISOString(),
    });
    appendMessage('c1', {
      id: 'd1',
      role: 'assistant',
      kind: 'assistant_draft',
      proposalId: 'gone',
      createdAt: new Date(2026, 9, 13, 9, 1).toISOString(),
    });
    appendMessage('c2', {
      id: 'u2',
      role: 'user',
      kind: 'user_text',
      content: 'coffee 9',
      createdAt: new Date(2026, 9, 13, 15, 0).toISOString(),
    });
    await render(<ChatHistoryScreen />);
    expect(screen.getAllByRole('header').map((header) => header.props.children)).toEqual([
      'Past days',
      expect.stringMatching(/^TUE 13 OCT/),
    ]);
    expect(screen.getByText('2 messages')).toBeTruthy();
    expect(screen.getByText('1 draft')).toBeTruthy();
    expect(screen.getAllByText('Is Netflix covered?')).toHaveLength(1);
    expect(screen.getAllByText('coffee 9')).toHaveLength(1);
    expect(
      screen.getAllByLabelText(/ messages?$/).map((row) => row.props.accessibilityLabel),
    ).toEqual(['coffee 9, 1 message', 'Is Netflix covered?, 2 messages']);
  });

  it('deletes a chat with Undo and opens one by its id', async () => {
    for (const { chats } of listChats()) for (const chat of chats) deleteChat(chat.id);
    appendMessage('c3', {
      id: 'u3',
      role: 'user',
      kind: 'user_text',
      content: 'Is Netflix covered?',
      createdAt: new Date(2026, 9, 14, 9, 0).toISOString(),
    });
    await render(<ChatHistoryScreen />);
    await fireEvent.press(screen.getByLabelText('Is Netflix covered?, 1 message'));
    expect(jest.mocked(router.dismissTo)).toHaveBeenCalledWith({ pathname: '/chat', params: { chat: 'c3' } });

    await fireEvent.press(screen.getByLabelText('Delete chats'));
    await fireEvent.press(screen.getByLabelText('Delete Is Netflix covered?'));
    expect(screen.getByText('No chats yet')).toBeTruthy();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ text: 'Chat deleted' }));
    await act(() => mockToast.mock.calls.at(-1)![0].undo());
    expect(screen.getByText('Is Netflix covered?')).toBeTruthy();
  });

  it('shows the sleepy cat before any day, and the thinking cat with Clear search when nothing matches', async () => {
    for (const { chats } of listChats()) for (const chat of chats) deleteChat(chat.id);
    await render(<ChatHistoryScreen />);
    expect(screen.getByText('No chats yet')).toBeTruthy();
    expect(screen.getByLabelText('Moni, sleepy')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Search chats'),
      'netflix',
    );
    expect(screen.getByText('No chats match')).toBeTruthy();
    expect(screen.getByLabelText('Moni, thinking')).toBeTruthy();

    await fireEvent.press(screen.getByText('Clear search'));
    expect(screen.getByLabelText('Moni, sleepy')).toBeTruthy();
  });
});
