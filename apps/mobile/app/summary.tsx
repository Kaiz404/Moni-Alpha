import { useValue } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useBudgetData } from '@/components/budget/use-budget';
import { Mascot, MoniGlyph } from '@/components/brand/mascot';
import { categoryLook } from '@/components/home/category-look';
import { useFieldBand } from '@/components/home/mint-field';
import { SpentHero } from '@/components/home/spent-hero';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Page, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { TintBubble, TransactionRow } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { openWithAi } from '@/lib/ai/consent/use-ai-gate';
import { useAuth } from '@/lib/auth/auth-context';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { financeOverview$, pendingProposals$ } from '@/lib/finance/selectors';
import * as haptics from '@/lib/haptics';
import { recordSummaryOpened, useHabit } from '@/lib/habit/habit';
import { hasLinkedAlerts } from '@/lib/notifications/evening';
import { wallets$ } from '@/lib/store';
import { createTransaction } from '@/lib/supabase/transactions';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { proposalRow } from '@/lib/transactions/row';
import { withAlpha } from '@/lib/theme/glyph-on';
import {
  addDays,
  amountsBetween,
  categoryLedger,
  chainLine,
  compactWalletNames,
  foldSlices,
  formatMoney,
  guessAmount,
  habitGuesses,
  periodDays,
  totalOf,
  transactionRow,
  type FinanceCategory,
  type FinanceProposal,
  type FinanceTransaction,
  type HabitGuess,
  type RowLookups,
} from '@repo/core';

const FIELD_GAP = 22;
const DOTS = 7;

/** "Wednesday, 14 Oct". */
function longDate(date: Date): string {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', options).format(date);
  return `${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
}

/**
 * Today's summary (OB-C3, OB-C4): what the evening notification opens. Today's rings and Moni's
 * chain, then what Moni caught for a user with bank alerts, or one-tap guesses for one who types.
 * Opening it counts the day.
 */
export default function SummaryScreen() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const tokens = useThemeTokens();
  const currency = useMainCurrency();
  const data = useBudgetData();
  const now = data.now;
  const today = deviceCalendar.dayKey(now);
  const overview = useValue(financeOverview$(userId));
  const proposals = useValue(pendingProposals$(userId));
  const linked = useValue(() => {
    wallets$.get();
    return hasLinkedAlerts();
  });
  const habit = useHabit(userId, today);
  const field = useFieldBand(FIELD_GAP);

  useEffect(() => {
    void recordSummaryOpened(today);
  }, [today]);

  const ledger = useMemo(
    () =>
      categoryLedger({
        now,
        transactions: data.transactions,
        currency,
        calendar: deviceCalendar,
        categoryIds: Object.keys(overview.categoriesById),
      }),
    [now, data.transactions, currency, overview.categoriesById],
  );
  const hero = useMemo(() => {
    const { start, end } = periodDays(ledger, 'today');
    const amounts = amountsBetween(ledger, start, end);
    return {
      totalMinor: totalOf(amounts),
      parts: foldSlices(amounts, 4).map((slice) => ({
        ...categoryLook(slice, overview.categoriesById, tokens),
        amountMinor: slice.amountMinor,
      })),
    };
  }, [ledger, overview.categoriesById, tokens]);
  const lookups = useMemo<RowLookups>(
    () => ({ categoriesById: overview.categoriesById, walletNames: compactWalletNames(overview.wallets) }),
    [overview.categoriesById, overview.wallets],
  );
  const shownUp = new Set(habit.days);
  const chainDays = habit.chain.doneToday ? habit.chain.days : habit.chain.days + 1;

  return (
    <Page
      headerScrolls
      screen="summary"
      kind="task"
      title={longDate(now)}
      onField={{ overline: 'Today' }}
      trailing={
        <View
          accessible
          accessibilityLabel={`${chainDays} ${chainDays === 1 ? 'day' : 'days'} in your chain`}
          className="h-11 flex-row items-center gap-2 rounded-full bg-on-field/15 px-4"
        >
          <IconSymbol
            name="circle-multiple-outline"
            size={18}
            color={tokens.lemon}
          />
          <Text className="font-display-bold text-[15px] text-on-field">
            {chainDays} {chainDays === 1 ? 'day' : 'days'}
          </Text>
        </View>
      }
      backdrop={field.backdrop}
    >
      <PageScroll
        contentContainerClassName="gap-3 px-5 pb-6"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={field.onScroll}
      >
        <View
          className="mt-1 gap-4"
          onLayout={field.onBandLayout}
        >
          <SpentHero
            parts={hero.parts}
            totalMinor={hero.totalMinor}
            currency={currency}
            period="today"
          />
          <View
            accessible
            accessibilityLabel={chainLine({ days: chainDays }, habit.rhythm)}
            className="flex-row items-center gap-3 rounded-card px-3 py-2"
            style={{ backgroundColor: withAlpha(tokens.onField, 0.1) }}
          >
            <Mascot
              mood={habit.chain.doneToday || habit.chain.days > 0 ? 'happy' : 'neutral'}
              size={64}
              alive
              decorative
            />
            <Text className="min-w-0 flex-1 font-display-bold text-[17px] text-on-field">
              {chainLine({ days: chainDays }, habit.rhythm)}
            </Text>
            <View className="flex-row gap-1.5">
              {Array.from({ length: DOTS }, (_, i) => {
                const day = addDays(today, i - DOTS + 1);
                const lit = shownUp.has(day) || day === today;
                return (
                  <View
                    key={day}
                    className="h-3 w-3 rounded-full"
                    style={
                      lit
                        ? { backgroundColor: tokens.mint }
                        : { borderWidth: 1.5, borderColor: withAlpha(tokens.onField, 0.35) }
                    }
                  />
                );
              })}
            </View>
          </View>
        </View>
        <View style={{ height: FIELD_GAP + 6 }} />
        {linked ? (
          <Caught
            currency={currency}
            today={today}
            lookups={lookups}
            transactions={overview.transactions}
            proposals={proposals}
          />
        ) : (
          <Guesses
            categoriesById={overview.categoriesById}
            guesses={habitGuesses({
              transactions: data.transactions,
              overrides: data.overrides,
              day: today,
              currency,
              calendar: deviceCalendar,
              limit: 4,
            })}
          />
        )}
      </PageScroll>
      {field.statusBar}
    </Page>
  );
}

function Caught({
  currency,
  today,
  lookups,
  transactions,
  proposals,
}: {
  currency: string;
  today: string;
  lookups: RowLookups;
  transactions: readonly FinanceTransaction[];
  proposals: readonly FinanceProposal[];
}) {
  const auto = transactions.filter((t) => t.autoAdded && deviceCalendar.dayKey(t.createdAt) === today);
  const waitingMinor = proposals.filter((p) => p.currency === currency).reduce((sum, p) => sum + Number(p.amountMinor ?? 0), 0);
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between px-1">
        <Text
          variant="caps"
          className="text-muted"
          accessibilityRole="header"
        >
          MONI CAUGHT TODAY
        </Text>
        {proposals.length ? (
          <Text
            variant="meta"
            className="text-ink-2"
          >
            {formatMoney(waitingMinor, currency)} waiting
          </Text>
        ) : null}
      </View>
      {auto.length || proposals.length ? (
        <ListCard>
          {auto.map((t) => (
            <TransactionRow
              key={t.id}
              testID={tid('summary', 'caught', t.id)}
              row={transactionRow(t, lookups)}
              metaLead="category"
              onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: t.id } })}
            />
          ))}
          {proposals.map((p) => (
            <TransactionRow
              key={p.id}
              testID={tid('summary', 'caught', p.id)}
              row={proposalRow(p, lookups)}
              metaLead="category"
              onPress={() => router.push({ pathname: '/review', params: { id: p.id } })}
            />
          ))}
        </ListCard>
      ) : (
        <Text
          variant="body"
          className="px-1 text-ink-2"
        >
          Nothing new from your banks today.
        </Text>
      )}
      <Button
        testID={tid('summary', proposals.length ? 'review' : 'done')}
        label={proposals.length ? 'Review' : 'Done'}
        onPress={() =>
          proposals.length ? router.replace({ pathname: '/review', params: { id: proposals[0]!.id } }) : router.back()
        }
        className="mt-2"
      />
    </View>
  );
}

function Guesses({
  guesses,
  categoriesById,
}: {
  guesses: HabitGuess[];
  categoriesById: Readonly<Record<string, FinanceCategory>>;
}) {
  const tokens = useThemeTokens();
  const [added, setAdded] = useState<ReadonlySet<string>>(new Set());
  const add = async (guess: HabitGuess) => {
    if (added.has(guess.key)) return;
    setAdded(new Set([...added, guess.key]));
    haptics.approve();
    try {
      await createTransaction(
        {
          walletId: guess.walletId,
          amountMinor: guess.amountMinor,
          type: 'expense',
          categoryId: guess.categoryId,
          merchant: guess.label,
          transactionDate: new Date().toISOString(),
        },
        'manual',
      );
    } catch {
      setAdded((now) => new Set([...now].filter((key) => key !== guess.key)));
      showToast({ text: `Couldn't add ${guess.label}. Try again.`, tone: 'removed' });
    }
  };
  return (
    <View className="gap-3">
      <Text
        variant="caps"
        className="px-1 text-muted"
        accessibilityRole="header"
      >
        ANYTHING ELSE TODAY?
      </Text>
      {guesses.length ? (
        <View className="flex-row flex-wrap gap-2.5">
          {guesses.map((guess) => {
            const done = added.has(guess.key);
            return (
              <Press
                key={guess.key}
                testID={tid('summary', 'guess', guess.key)}
                accessibilityLabel={`${guess.label}, about ${guessAmount(guess)}${done ? ', added' : ''}`}
                accessibilityState={{ selected: done }}
                onPress={() => void add(guess)}
                className={`min-h-[64px] grow basis-[45%] flex-row items-center gap-3 rounded-tile px-3.5 py-3 ${done ? 'bg-primary' : 'bg-card'}`}
              >
                {done ? (
                  <View className="h-[42px] w-[42px] items-center justify-center rounded-full bg-mint">
                    <IconSymbol
                      name="check"
                      size={20}
                      color={tokens.onCategory}
                    />
                  </View>
                ) : (
                  <TintBubble
                    icon={resolveTransactionIcon(categoriesById[guess.categoryId ?? '']?.icon, 'expense')}
                    color={categoriesById[guess.categoryId ?? '']?.color ?? null}
                    size={42}
                  />
                )}
                <View className="min-w-0 flex-1">
                  <Text
                    variant="rowTitle"
                    className={done ? 'text-primary-foreground' : 'text-foreground'}
                    numberOfLines={1}
                  >
                    {guess.label}
                  </Text>
                  <Text
                    variant="meta"
                    className={done ? 'text-primary-foreground' : 'text-muted'}
                    numberOfLines={1}
                  >
                    about {guessAmount(guess)}
                  </Text>
                </View>
              </Press>
            );
          })}
        </View>
      ) : null}
      <View className="h-12 flex-row items-center gap-2.5 rounded-full border-[1.5px] border-hairline bg-card pl-4 pr-1">
        <Press
          testID={tid('summary', 'type')}
          accessibilityLabel="Type what you spent"
          onPress={() => router.push({ pathname: '/chat', params: { focus: '1' } })}
          pressedClassName="bg-transparent"
          className="h-11 flex-1 flex-row items-center gap-2.5"
        >
          <View pointerEvents="none">
            <MoniGlyph
              size={20}
              color={tokens.deepMint}
            />
          </View>
          <Text
            variant="body"
            className="flex-1 text-ink-2"
          >
            Type what you spent
          </Text>
        </Press>
        <Press
          testID={tid('summary', 'say')}
          accessibilityLabel="Say it"
          onPress={() => openWithAi('add', () => router.push('/capture/say'))}
          className="h-10 w-10 items-center justify-center rounded-full bg-sand"
        >
          <IconSymbol
            name="microphone"
            size={20}
            color={tokens.foreground}
          />
        </Press>
      </View>
      <Button
        testID={tid('summary', 'done')}
        label="Done"
        onPress={() => router.back()}
        className="mt-2"
      />
    </View>
  );
}
