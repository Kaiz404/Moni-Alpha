import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Mascot } from '@/components/brand/mascot';
import {
  SoftBubble,
  type SoftTint,
} from '@/components/chat/ink-card';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListSection } from '@/components/ui/list-card';
import { Page, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { SearchField } from '@/components/ui/search-field';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import {
  deleteChat,
  listChats,
  restoreChat,
  subscribeChats,
  type Chat,
  type ChatMessage,
} from '@/lib/ai/chat/messages';
import { financeProjection$ } from '@/lib/finance/projection';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { dateLabel, dayLabel, formatSignedMoney } from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

type Topic = { icon: string | null; tint: SoftTint };

type Row = {
  chat: Chat;
  title: string;
  count: number;
  pill: { text: string; tone: 'draft' | 'added' } | null;
  preview: string;
  topic: Topic;
  searchText: string;
};

/** The bubble a chat wears: what its latest card was about, or Moni's cat on Lilac for plain talk. */
function topicOf(messages: readonly ChatMessage[]): Topic {
  const projection = financeProjection$.peek();
  const categoryTopic = (
    categoryId: string | null | undefined,
    type: 'expense' | 'income',
  ): Topic => {
    const category = categoryId
      ? projection.categoriesById[categoryId]
      : null;
    return category
      ? {
          icon: resolveTransactionIcon(category.icon, type),
          tint: { color: category.color },
        }
      : { icon: 'receipt-text-outline', tint: 'sand' };
  };
  for (const message of [...messages].reverse()) {
    if (message.kind === 'assistant_draft') {
      const proposal = projection.proposalsById[message.proposalId];
      return categoryTopic(
        proposal?.categoryId,
        proposal?.type === 'income' ? 'income' : 'expense',
      );
    }
    if (message.kind !== 'assistant_card') continue;
    switch (message.card.kind) {
      case 'category_spend':
        return categoryTopic(message.card.categoryId, 'expense');
      case 'bill_due':
        return { icon: 'repeat', tint: 'lemon' };
      case 'budget_progress':
        return { icon: 'calendar-blank', tint: 'mint' };
      case 'captures':
        return { icon: 'inbox-arrow-down', tint: 'lilac' };
    }
  }
  return { icon: 'moni', tint: 'lilac' };
}

/** The latest thing said that a row can quote: words, a draft's merchant and amount, or its outcome. */
function previewOf(messages: readonly ChatMessage[]): string {
  const projection = financeProjection$.peek();
  for (const message of [...messages].reverse()) {
    switch (message.kind) {
      case 'user_text':
      case 'user_image':
      case 'assistant_clarify':
      case 'assistant_card':
      case 'assistant_budget_pick':
      case 'assistant_budget_question':
        if (message.content) return message.content;
        break;
      case 'assistant_text':
        if (message.status === 'done') return message.content;
        break;
      case 'assistant_draft': {
        const proposal = projection.proposalsById[message.proposalId];
        if (!message.outcome && proposal?.amountMinor != null)
          return `${proposal.merchant ?? proposal.description ?? 'Capture'}, ${formatSignedMoney(proposal.type ?? 'expense', proposal.amountMinor, proposal.currency).replace(/^[−+]/, '')}`;
        break;
      }
      case 'assistant_budget_draft':
      case 'assistant_status':
      case 'assistant_noticed':
        break;
    }
  }
  return '';
}

function toRow(chat: Chat, today: string): Row {
  const title = chat.title || 'Moni noticed';
  const talk = chat.messages.filter(
    (m) =>
      m.kind !== 'assistant_status' && m.kind !== 'assistant_noticed',
  );
  const drafts = chat.messages.filter(
    (m) => m.kind === 'assistant_draft',
  );
  const open = drafts.filter((m) => !m.outcome).length;
  const added = drafts.find((m) => m.outcome?.kind === 'approved');
  const words = chat.messages
    .map((m) => {
      if ('content' in m) return m.content;
      if (m.kind === 'assistant_draft') return m.outcome?.title ?? '';
      return '';
    })
    .join(' ');
  const latest = previewOf(chat.messages);
  const preview = latest === title ? '' : latest;
  return {
    chat,
    title,
    count: talk.length,
    pill: open
      ? {
          text: `${open} ${open === 1 ? 'draft' : 'drafts'}`,
          tone: 'draft',
        }
      : added?.kind === 'assistant_draft' && added.outcome
        ? {
            text: `Added ${added.outcome.title.split(' ').at(-1)}`,
            tone: 'added',
          }
        : null,
    preview,
    topic: topicOf(chat.messages),
    searchText: `${title} ${dayLabel(chat.day, today)} ${dateLabel(chat.day, today)} ${words} ${latest}`.toLowerCase(),
  };
}

/** V2H-ChatHistory: every chat under the day it began, titled by its first question, with search and delete with Undo. */
export default function ChatHistoryScreen() {
  const tokens = useThemeTokens();
  const [days, setDays] = useState(listChats);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(
    () => subscribeChats(() => setDays(listChats())),
    [],
  );

  const today = deviceCalendar.dayKey(new Date());
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return days
      .map(({ day, chats }) => ({
        name: dayLabel(day, today),
        rows: chats.map((chat) => toRow(chat, today)).filter((row) => !q || row.searchText.includes(q)),
      }))
      .filter((group) => group.rows.length);
  }, [days, query, today]);

  const remove = (row: Row) => {
    const removed = deleteChat(row.chat.id);
    if (!removed) return;
    showToast({
      text: 'Chat deleted',
      tone: 'removed',
      undo: () => restoreChat(removed),
    });
  };

  return (
    <Page
      headerScrolls
      screen="chat"
      kind="pushed"
      title="Past days"
      trailing={
        editing ? (
          <HeaderIconButton
            testID={tid('chat', 'history', 'edit')}
            accessibilityLabel="Done deleting"
            icon="check"
            active
            onPress={() => setEditing(false)}
          />
        ) : (
          <HeaderIconButton
            testID={tid('chat', 'history', 'edit')}
            accessibilityLabel="Delete chats"
            icon="pencil-outline"
            onPress={() => setEditing(true)}
          />
        )
      }
    >
      <PageScroll
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-10"
        keyboardShouldPersistTaps="handled"
      >
        <SearchField
          testID={tid('chat', 'history', 'search')}
          accessibilityLabel="Search chats"
          placeholder="Search a chat, shop or amount"
          value={query}
          onChangeText={setQuery}
        />

        {groups.map((group) => (
          <ListSection
            key={group.name}
            label={group.name}
          >
            {group.rows.map((row) => (
              <View
                key={row.chat.id}
                className="flex-row items-center"
              >
                <Press
                  testID={tid('chat', 'history', 'chat', row.chat.id)}
                  disabled={editing}
                  accessibilityLabel={`${row.title}, ${row.count} ${row.count === 1 ? 'message' : 'messages'}${row.preview ? `, ${row.preview}` : ''}`}
                  onPress={() =>
                    router.dismissTo({
                      pathname: '/chat',
                      params: { chat: row.chat.id },
                    })
                  }
                  className="min-h-[66px] flex-1 flex-row items-center gap-3.5 py-3 pl-[18px] pr-3"
                >
                  <SoftBubble
                    icon={row.topic.icon}
                    tint={row.topic.tint}
                    size={42}
                  />
                  <View className="min-w-0 flex-1">
                    <Text
                      variant="rowTitle"
                      className="text-foreground"
                      numberOfLines={1}
                    >
                      {row.title}
                    </Text>
                    <View className="flex-row items-center gap-1.5">
                      <Text
                        variant="meta"
                        className="text-foreground"
                      >
                        {`${row.count} ${row.count === 1 ? 'message' : 'messages'}`}
                      </Text>
                      {row.pill ? (
                        <View
                          className={`h-5 justify-center rounded-full px-2 ${row.pill.tone === 'draft' ? 'bg-pending-fill' : 'bg-primary-muted'}`}
                        >
                          <Text
                            className="text-[12px] font-display-bold"
                            numberOfLines={1}
                            style={{
                              color:
                                row.pill.tone === 'draft'
                                  ? tokens.states.pending
                                  : tokens.states.approved,
                            }}
                          >
                            {row.pill.text}
                          </Text>
                        </View>
                      ) : null}
                      {row.preview ? (
                        <Text
                          variant="meta"
                          className="min-w-0 flex-1 text-muted"
                          numberOfLines={1}
                        >
                          {row.preview}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  {editing ? null : (
                    <IconSymbol
                      name="chevron-right"
                      size={20}
                      color={tokens.muted}
                    />
                  )}
                </Press>
                {editing ? (
                  <Press
                    testID={tid('chat', 'history', 'delete', row.chat.id)}
                    accessibilityLabel={`Delete ${row.title}`}
                    onPress={() => remove(row)}
                    pressedClassName="bg-destructive-pressed"
                    className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-destructive-fill"
                  >
                    <IconSymbol
                      name="trash-can-outline"
                      size={20}
                      color={tokens.states.destructive}
                    />
                  </Press>
                ) : null}
              </View>
            ))}
          </ListSection>
        ))}

        {groups.length === 0 ? (
          <View className="items-center gap-2 px-2 py-7">
            <Mascot
              mood={query ? 'thinking' : 'sleepy'}
              size={72}
              alive={!query}
            />
            <Text
              variant="cardTitle"
              className="mt-1 text-center text-foreground"
            >
              {query ? 'No chats match' : 'No chats yet'}
            </Text>
            <Text className="text-center text-[14px] leading-[20px] text-ink-2">
              {query
                ? 'Try a word, a shop, a category or an amount.'
                : 'Your chats with Moni land here, by day.'}
            </Text>
            {query ? (
              <Press
                testID={tid('chat', 'history', 'clear')}
                onPress={() => setQuery('')}
                radius={{ rest: 22, pressed: 16 }}
                pressedClassName="bg-hairline"
                className="mt-2 h-11 justify-center bg-sand px-[18px]"
              >
                <Text className="text-[15px] leading-[21px] font-display-semibold text-foreground">
                  Clear search
                </Text>
              </Press>
            ) : null}
          </View>
        ) : null}
      </PageScroll>
    </Page>
  );
}
