import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
  type ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatCat, chatMood } from '@/components/chat/chat-cat';
import { ChatInputBar } from '@/components/chat/chat-input-bar';
import { chatTime } from '@/components/chat/chat-time';
import { BillChips } from '@/components/chat/bill-chips';
import { BlankGreeting, StarterCards } from '@/components/chat/blank-slate';
import { sampleSpend } from '@/lib/finance/samples';
import { MessageBubble } from '@/components/chat/message-bubble';
import { questionBefore, reportableAnswer } from '@/lib/ai/chat/report';
import { openReport } from '@/lib/reports/open-report';
import { foldedOnReopen } from '@/components/chat/thread-fold';
import { AiTag } from '@/components/ui/ai-tag';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Page } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { peekAnswerSnapshot } from '@/lib/ai/chat/answer-snapshot';
import {
  appendMessage,
  keepUnchanged,
  listThreads,
  readThread,
  readTodayThread,
  subscribeThreads,
  type ChatMessage,
  type NoticedItem,
  type QuickReplyOption,
} from '@/lib/ai/chat/messages';
import { answerBudgetStep, startBudgetAsk, type OpenBudgetStep } from '@/lib/ai/chat/budget-ask';
import { noticedItems } from '@/lib/ai/chat/noticed';
import { handleQuickReply, sendChatMessage } from '@/lib/ai/chat/orchestrator';
import { todayThreadDay } from '@/lib/ai/chat/sessions';
import { useAiGate } from '@/lib/ai/consent/use-ai-gate';
import { useAuth } from '@/lib/auth/auth-context';
import { financeProjection$ } from '@/lib/finance/projection';
import { pendingProposals$ } from '@/lib/finance/selectors';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { scanAndNormalizeReceipt } from '@/lib/receipts/scan-receipt';
import {
  buildSpeechRecognitionOptions,
  micLevel,
  ensureSpeechPermissions,
  getTranscriptFromResult,
  mergeTranscriptWithBase,
  prepareOfflineSpeechModel,
} from '@/lib/speech/speech-recognition';
import { tid } from '@/lib/test-ids';
import MoniAndroidApps from '@/modules/moni-android-apps';
import { dateLabel, parseDayKey, type ForcedIntent } from '@repo/core';
import { deviceCalendar } from '@/lib/dates/device-calendar';

function idsOf(param: string | undefined): string[] {
  return [...new Set((param ?? '').split(',').map((id) => id.trim()).filter(Boolean))];
}

function ThreadGap() {
  return <View className="h-3" />;
}

function dayTitle(day: string, now: Date): string {
  const label = dateLabel(parseDayKey(day) ?? deviceCalendar.dayKey(now), deviceCalendar.dayKey(now));
  return day === todayThreadDay(now) ? `Today, ${label}` : label;
}

const MIC_EASE = { duration: 100, easing: Easing.bezier(0.23, 1, 0.32, 1) };

const NOTHING_ASKED: ReadonlySet<string> = new Set();
const STREAM_STEP_PX = 32;

type ThreadProps = {
  messages: ChatMessage[];
  day: string;
  /** How many of the oldest messages hide under "Earlier today" until tapped. */
  folded: number;
  onQuickReply: (option: QuickReplyOption, message: ChatMessage) => void;
  onNoticed: (item: NoticedItem) => void;
  onBudgetReply: (step: OpenBudgetStep, answer: string) => void;
};

/**
 * The thread, apart from the composer so typing never re-renders it. Bubbles are memoised and
 * keep their message objects across thread writes, so a new message renders only itself.
 */
const Thread = memo(function Thread({ messages, day, folded, onQuickReply, onNoticed, onBudgetReply }: ThreadProps) {
  const tokens = useThemeTokens();
  const [unfolded, setUnfolded] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const contentHeight = useRef(0);
  const listHeight = useRef(0);
  // Not FlatList.scrollToEnd: it reckons the end from the last cell's measured height, which lags the
  // content size when a tall card arrives, and it stops with that card under the composer.
  const scrollThreadToEnd = (animated: boolean) =>
    listRef.current?.scrollToOffset({
      offset: Math.max(contentHeight.current - listHeight.current, 0),
      animated,
    });

  const hidden = unfolded ? 0 : Math.min(folded, messages.length);
  const shown = useMemo(() => messages.slice(hidden), [messages, hidden]);
  const asked = useMemo(
    () => new Set(messages.flatMap((message) => (message.kind === 'user_text' ? [message.content] : []))),
    [messages],
  );
  const lastId = messages.at(-1)?.id;
  // Read when a flag is tapped, so a new message doesn't re-render every bubble for it.
  const thread = useRef(messages);
  useEffect(() => {
    thread.current = messages;
  }, [messages]);
  const onReport = useCallback((message: ChatMessage) => {
    const answer = reportableAnswer(message);
    if (!answer) return;
    void openReport({
      kind: 'ai_answer',
      answer,
      question: questionBefore(thread.current, message.id),
      chatMessageId: message.id,
    });
  }, []);
  const renderItem = useCallback(
    ({ item }: { item: ChatMessage }) => (
      <MessageBubble
        message={item}
        asked={item.kind === 'assistant_noticed' ? asked : NOTHING_ASKED}
        onQuickReply={onQuickReply}
        onNoticed={onNoticed}
        open={
          item.id === lastId &&
          (item.kind === 'assistant_budget_pick' || item.kind === 'assistant_budget_question')
        }
        onBudgetReply={onBudgetReply}
        onReport={onReport}
      />
    ),
    [asked, onQuickReply, onNoticed, lastId, onBudgetReply, onReport],
  );

  return (
    <FlatList
      ref={listRef}
      data={shown}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="grow justify-end px-5 pb-3 pt-1"
      onContentSizeChange={(_width, height) => {
        // A streaming reply grows a few pixels a frame; following it without animation keeps
        // its newest line pinned instead of restarting a scroll animation every frame.
        const grew = height - contentHeight.current;
        contentHeight.current = height;
        scrollThreadToEnd(grew > STREAM_STEP_PX);
      }}
      onLayout={(event) => {
        listHeight.current = event.nativeEvent.layout.height;
        scrollThreadToEnd(false);
      }}
      ListHeaderComponent={
        messages.length ? (
          <View className="mb-3 gap-3">
            <Text
              variant="caps"
              className="text-center text-muted"
            >
              {dayTitle(day, new Date())}
            </Text>
            {folded > 0 ? (
              <Press
                testID={tid('chat', 'earlier')}
                accessibilityState={{ expanded: unfolded }}
                onPress={() => setUnfolded((open) => !open)}
                radius={{ rest: 22, pressed: 16 }}
                className="min-h-11 flex-row items-center gap-2.5 border-[1.5px] border-hairline pl-3.5 pr-2"
              >
                <IconSymbol
                  name="clock-outline"
                  size={18}
                  color={tokens.ink2}
                />
                <Text className="flex-1 text-[15px] leading-[20px] font-display-semibold text-foreground">
                  {`${folded} ${folded === 1 ? 'message' : 'messages'} earlier today`}
                </Text>
                <IconSymbol
                  name={unfolded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={tokens.muted}
                />
              </Press>
            ) : null}
          </View>
        ) : null
      }
      ItemSeparatorComponent={ThreadGap}
      renderItem={renderItem}
    />
  );
});

export default function ChatScreen() {
  const mainCurrency = useMainCurrency();
  const tokens = useThemeTokens();
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  // The body lifts the composer by the keyboard's height, so the window must not pan as well.
  // A build older than this function has no such call, and it keeps the double shift.
  useFocusEffect(
    useCallback(() => {
      void MoniAndroidApps.setKeyboardPansWindowAsync?.(false);
      return () => void MoniAndroidApps.setKeyboardPansWindowAsync?.(true);
    }, []),
  );
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    draft?: string;
    day?: string;
    focus?: string;
    /** Suggest a budget (#139): `total`, a category id, or `pick` to ask which. */
    suggest?: string;
    /** `edit` hands the suggested amount back to Edit budgets. */
    into?: string;
    /** Bills to ask about (B1, C2), comma-separated ids; they show as chips above the composer. */
    bills?: string;
  }>();
  const today = todayThreadDay();
  const [viewDay, setViewDay] = useState(params.day ?? today);
  const isToday = viewDay === today;
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    viewDay === today ? readTodayThread().messages : readThread(viewDay).messages,
  );
  const [firstRun] = useState(() => listThreads().length === 0);
  const folded = useRef<number | null>(null);
  if (folded.current === null) {
    const pending = pendingProposals$(user?.id ?? null).peek();
    folded.current = isToday
      ? foldedOnReopen(messages, new Set(pending.map((proposal) => proposal.id)), new Date())
      : 0;
  }
  const [input, setInput] = useState(params.draft ?? '');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [bills, setBills] = useState<string[]>(() => idsOf(params.bills));
  // Who asked: a tap stays open until Done, and a hold ends with the finger.
  const [listening, setListening] = useState<'tap' | 'hold' | null>(null);

  const inputRef = useRef(input);
  inputRef.current = input;
  const speechBase = useRef('');
  const sendOnEnd = useRef(false);
  const fingerDown = useRef(false);
  const reduceMotion = useReducedMotion();
  const level = useSharedValue(0);

  useEffect(() => {
    if (viewDay !== today) folded.current = 0;
    setMessages((shown) => keepUnchanged(shown, readThread(viewDay).messages));
    return subscribeThreads((day) => {
      if (day === viewDay) setMessages((shown) => keepUnchanged(shown, readThread(day).messages));
    });
  }, [viewDay, today]);

  useEffect(() => {
    if (params.draft) setInput(params.draft);
  }, [params.draft]);

  useEffect(() => {
    if (!params.bills) return;
    setBills(idsOf(params.bills));
    setViewDay(todayThreadDay());
  }, [params.bills]);

  useEffect(() => {
    if (params.day) setViewDay(params.day);
  }, [params.day]);

  // "Moni noticed" opens today's thread once a day, when something stands out.
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !isToday || firstRun) return;
    if (readThread(today).messages.some((m) => m.kind === 'assistant_noticed')) return;
    const now = new Date();
    const waiting = pendingProposals$(userId).peek();
    const snapshot = peekAnswerSnapshot(userId, now);
    const items = noticedItems(
      snapshot,
      {
        count: waiting.length,
        amount: waiting
          .filter((proposal) => proposal.currency === snapshot.currency)
          .reduce((sum, proposal) => sum + Number(proposal.amountMinor ?? 0), 0),
      },
      now,
    );
    if (items.length)
      appendMessage({
        id: `noticed-${today}`,
        role: 'assistant',
        kind: 'assistant_noticed',
        items,
        createdAt: now.toISOString(),
      });
  }, [user?.id, isToday, firstRun, today]);

  const withAi = useAiGate('chat');
  const send = useCallback(
    (text: string, forcedIntent?: ForcedIntent) => {
      const image = attachedImage;
      const about = bills;
      if (!text.trim() && !image) return;
      withAi(() => {
        setInput('');
        setAttachedImage(null);
        setBills([]);
        setViewDay(todayThreadDay());
        void sendChatMessage({ text, imageUri: image, forcedIntent, bills: about }).catch((error) =>
          console.warn('[chat] send failed', error),
        );
      });
    },
    [attachedImage, bills, withAi],
  );

  useSpeechRecognitionEvent('result', (event: ExpoSpeechRecognitionResultEvent) => {
    const text = getTranscriptFromResult(event);
    if (text) setInput(mergeTranscriptWithBase(speechBase.current, text));
  });
  useSpeechRecognitionEvent('volumechange', (event) => {
    if (reduceMotion) return;
    level.set(withTiming(micLevel(event.value), MIC_EASE));
  });
  useSpeechRecognitionEvent('end', () => {
    level.set(0);
    setListening(null);
    if (sendOnEnd.current) {
      sendOnEnd.current = false;
      send(inputRef.current);
    }
  });
  useSpeechRecognitionEvent('error', () => {
    sendOnEnd.current = false;
    setListening(null);
  });

  const listen = async (by: 'tap' | 'hold') => {
    try {
      if (!(await ensureSpeechPermissions())) return;
      await prepareOfflineSpeechModel({ allowDialog: true });
      // A permission or download dialog can outlast the finger that asked for it.
      if (by === 'hold' && !fingerDown.current) return;
      speechBase.current = input;
      setListening(by);
      ExpoSpeechRecognitionModule.start(buildSpeechRecognitionOptions());
    } catch {
      setListening(null);
    }
  };

  const cancelListen = () => {
    sendOnEnd.current = false;
    ExpoSpeechRecognitionModule.abort();
    setInput(speechBase.current);
    setListening(null);
  };
  const doneListen = () => {
    sendOnEnd.current = true;
    ExpoSpeechRecognitionModule.stop();
  };

  useEffect(() => {
    const suggest = params.suggest;
    if (!suggest) return;
    router.setParams({ suggest: undefined, into: undefined });
    const category = financeProjection$.categoriesById[suggest].peek();
    const target =
      suggest === 'total'
        ? ({ kind: 'total' } as const)
        : category
          ? ({ kind: 'category', id: category.id, name: category.name } as const)
          : null;
    const into = params.into === 'edit' ? 'edit' : 'save';
    withAi(() => {
      setViewDay(todayThreadDay());
      void startBudgetAsk(target, into).catch((error) => console.warn('[chat] budget ask failed', error));
    });
  }, [params.suggest, params.into, withAi]);

  const onBudgetReply = useCallback(
    (step: OpenBudgetStep, answer: string) =>
      withAi(() => void answerBudgetStep(step, answer).catch((error) => console.warn('[chat] budget reply failed', error))),
    [withAi],
  );

  const onQuickReply = useCallback((option: QuickReplyOption, message: ChatMessage) => {
    if (message.kind !== 'assistant_clarify') return;
    withAi(() => void handleQuickReply(option, message.pendingContext, message.pendingImageUri));
  }, [withAi]);

  const sendRef = useRef(send);
  sendRef.current = send;
  const userId = user?.id ?? null;
  const onNoticed = useCallback(
    (item: NoticedItem) => {
      if (item.target.kind === 'ask') {
        sendRef.current(item.target.question, 'analyze');
        return;
      }
      const [first] = pendingProposals$(userId).peek();
      if (first) router.push({ pathname: '/review', params: { id: first.id } });
    },
    [userId],
  );

  const answered = messages.some(
    (m) => m.kind === 'assistant_card' || (m.kind === 'assistant_text' && m.status === 'done'),
  );
  const blank = isToday && !messages.length;
  const now = new Date();

  const body = useAnimatedStyle(() => ({
    paddingBottom: Math.max(keyboard.height.get() - insets.bottom, 0),
  }));

  return (
    <Page
      screen="chat"
      kind="pushed"
      title="Moni"
      titleTag={<AiTag />}
      mark={blank ? undefined : <ChatCat mood={chatMood(messages, listening !== null)} />}
      subtitle={isToday ? `${dayTitle(viewDay, now)} at ${chatTime(now.toISOString())}` : dayTitle(viewDay, now)}
      trailing={
        <HeaderIconButton
          testID={tid('chat', 'history')}
          accessibilityLabel="Past days"
          icon="history"
          onPress={() => router.push('/chat/history')}
        />
      }
    >
      <Animated.View
        className="flex-1"
        style={body}
      >
        {blank ? (
          <BlankGreeting
            name={user?.user_metadata?.display_name ?? user?.user_metadata?.full_name ?? null}
            mood={listening !== null ? 'listening' : 'neutral'}
          />
        ) : null}
        <Thread
          messages={messages}
          day={viewDay}
          folded={folded.current}
          onQuickReply={onQuickReply}
          onNoticed={onNoticed}
          onBudgetReply={onBudgetReply}
        />
        {blank ? <StarterCards currency={mainCurrency} onStarter={setInput} /> : null}
        <ChatInputBar
          input={input}
          onChangeText={setInput}
          placeholder={blank ? `Try “${sampleSpend(mainCurrency)}”` : 'Ask or add a transaction'}
          attachedImage={attachedImage}
          attachments={
            <BillChips
              ids={bills}
              onRemove={(id) => setBills((all) => all.filter((other) => other !== id))}
            />
          }
          onRemoveImage={() => setAttachedImage(null)}
          onOpenCamera={() =>
            void scanAndNormalizeReceipt().then((uri) => {
              if (uri) setAttachedImage(uri);
            })
          }
          onSend={() => send(input)}
          listening={listening === 'tap'}
          onListen={() => void listen('tap')}
          onCancelListen={cancelListen}
          onDoneListen={doneListen}
          onHoldStart={() => {
            fingerDown.current = true;
            void listen('hold');
          }}
          onHoldEnd={(send) => {
            fingerDown.current = false;
            if (!listening) return;
            if (send) doneListen();
            else cancelListen();
          }}
          level={level}
          autoFocus={params.focus === '1'}
          bottomInset={answered ? 6 : Math.max(8, 16 - insets.bottom)}
        />
        {answered ? (
          <Text
            variant="smallest"
            className="bg-canvas px-5 text-center text-muted"
            style={{ paddingBottom: Math.max(8, 16 - insets.bottom) }}
          >
            Moni can be wrong. Check important numbers.
          </Text>
        ) : null}
        <LinearGradient
          pointerEvents="none"
          colors={[tokens.canvas, `${tokens.canvas}00`]}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 12 }}
        />
      </Animated.View>
    </Page>
  );
}
