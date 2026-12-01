import { useValue } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { CategoryBubble } from '@/components/categories/category-bubble';
import { CategorySpark } from '@/components/categories/category-spark';
import { Button } from '@/components/ui/button';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Page, PageActions, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { TintBubble } from '@/components/ui/transaction-row';
import { ReorderHandle, ReorderItem, useReorder } from '@/components/wallets/reorder';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useAuth } from '@/lib/auth/auth-context';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { budgetProgress$, categoriesForUser$, transactions$ } from '@/lib/finance/selectors';
import { arrangeCategories } from '@/lib/supabase/categories';
import { ensureFinanceTimezone } from '@/lib/supabase/profile';
import { tid } from '@/lib/test-ids';
import {
  listParams,
  categoryMonths,
  type CategoryListRow,
  formatMoney,
  moveCategory,
} from '@repo/core';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { deviceCalendar } from '@/lib/dates/device-calendar';

type Kind = 'expense' | 'income';

function dayOf(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}
type Category = Pick<CategoryListRow, 'id' | 'userId' | 'name' | 'icon' | 'color' | 'type'>;

const ROW = 66;
const MODE_SWAP = { enter: FadeIn.duration(180), exit: FadeOut.duration(120) };

const KINDS = [
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
] as const;

function Bubble({ category }: { category: Category }) {
  const icon = resolveTransactionIcon(category.icon, category.type ?? 'expense');
  return category.userId && category.color ? (
    <CategoryBubble icon={icon} color={category.color} />
  ) : (
    <TintBubble icon={icon} color={category.color} />
  );
}

function Row({
  category,
  meta,
  trailing,
  onPress,
}: {
  category: Category;
  meta: string;
  trailing?: ReactNode;
  onPress: () => void;
}) {
  return (
    <Press
      testID={tid('activity', 'categories', 'row', category.id)}
      accessibilityLabel={`${category.name}, ${meta}`}
      onPress={onPress}
      className="min-h-[66px] flex-row items-center gap-3.5 px-[18px] py-3"
    >
      <Bubble category={category} />
      <View className="min-w-0 flex-1">
        <Text variant="rowTitle" className="text-foreground" numberOfLines={1}>
          {category.name}
        </Text>
        <Text
          variant="meta"
          className="text-ink-2"
          numberOfLines={1}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {meta}
        </Text>
      </View>
      {trailing}
    </Press>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text variant="caps" className="text-ink-2" accessibilityRole="header">
      {children}
    </Text>
  );
}

/** Reorder's save: a refusal (an older server, an offline sign-out) says why instead of failing silently. */
function arrange(list: { id: string; hidden: boolean }[]) {
  arrangeCategories(list).catch((error: unknown) =>
    Alert.alert('Not saved', error instanceof Error ? error.message : 'Try again.'),
  );
}

/**
 * V2A-Categories: one flat list a type, in the user's order. Reorder in the header gives each row a
 * drag handle and an eye that hides it from pickers and filters, as Wallets' Reorder does (#170).
 */
export default function CategoriesScreen() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const tokens = useThemeTokens();
  const currency = useMainCurrency();
  const categories = useValue(categoriesForUser$(userId));
  const all = useValue(transactions$({ userId }));
  const [timezone, setTimezone] = useState('UTC');
  const progress = useValue(budgetProgress$(userId, timezone));
  const [kind, setKind] = useState<Kind>('expense');
  const [reordering, setReordering] = useState(false);
  const todayKey = deviceCalendar.dayKey(new Date());
  const today = dayOf(todayKey);

  useEffect(() => {
    void ensureFinanceTimezone()
      .then(setTimezone)
      .catch(() => {});
  }, []);

  const months = categoryMonths(all, currency, today, deviceCalendar);
  const listed = categories.filter(
    (category) =>
      category.type === kind &&
      category.isActive &&
      (category.userId === null || category.userId === userId),
  );
  const shown = listed.filter((category) => !category.hidden);
  const hasOwn = listed.some((category) => category.userId === userId);
  const since = `1 ${today.toLocaleDateString('en-US', { month: 'short' })}`;

  const spent = (category: Category) =>
    months[category.id]?.at(-1) ?? 0;

  const presetMeta = (category: Category) => {
    const amount = formatMoney(spent(category), currency);
    if (kind === 'income') return `${amount} this month`;
    const budget = progress.find(
      (row) =>
        row.categoryId === category.id &&
        row.currency === currency &&
        row.budgetAmountMinor !== null,
    );
    if (!budget?.budgetAmountMinor) return `${amount}, no budget`;
    const left = Number(budget.budgetAmountMinor) - spent(category);
    return left < 0
      ? `${amount}, ${formatMoney(-left, currency, { whole: true })} over`
      : `${amount} of ${formatMoney(budget.budgetAmountMinor, currency, { whole: true })}`;
  };

  /** Expense categories open their page; income has no budget, so it lists the month's rows under Categories. */
  const open = (category: Category) =>
    kind === 'expense'
      ? router.push({ pathname: '/budget/[categoryId]', params: { categoryId: category.id } })
      : router.push({
          pathname: '/transactions',
          params: listParams(category.name, {
            kind: 'category',
            categoryId: category.id,
            month: todayKey.slice(0, 7),
          }),
        });
  const create = () =>
    router.push({ pathname: '/categories/form', params: { type: kind } });

  const kinds = (
    <Segmented
      screen="activity"
      name="categories-kind"
      options={KINDS}
      value={kind}
      onChange={setKind}
      accessibilityLabel="Category type"
    />
  );

  return (
    <Page
      headerScrolls
      screen="activity"
      kind="pushed"
      title="Categories"
      trailing={
        <>
          <HeaderIconButton
            testID={tid('activity', 'categories', 'reorder')}
            icon="swap-vertical"
            accessibilityLabel="Reorder categories"
            active={reordering}
            onPress={() => setReordering((on) => !on)}
          />
          <HeaderIconButton
            testID={tid('activity', 'categories', 'new')}
            icon="plus"
            accessibilityLabel={kind === 'income' ? 'New income category' : 'New expense category'}
            onPress={create}
          />
        </>
      }
    >
      {reordering ? (
        <>
          <PageScroll contentContainerClassName="gap-3 px-screen pb-10">
            {kinds}
            <Animated.View entering={MODE_SWAP.enter} exiting={MODE_SWAP.exit}>
              <ReorderList
                key={kind}
                categories={listed}
                onArrange={arrange}
              />
            </Animated.View>
          </PageScroll>
          <PageActions>
            <Button
              testID={tid('activity', 'categories', 'reorder-done')}
              className="flex-1"
              label="Done"
              pinned
              onPress={() => setReordering(false)}
            />
          </PageActions>
        </>
      ) : (
        <PageScroll contentContainerClassName="gap-3 px-screen pb-10">
          {kinds}

          {shown.length ? (
            <View className="gap-1.5">
              <View className="px-1.5">
                <SectionLabel>{`Since ${since}`}</SectionLabel>
              </View>
              <ListCard>
                {shown.map((category) => (
                  <Row
                    key={category.id}
                    category={category}
                    meta={presetMeta(category)}
                    onPress={() => open(category)}
                    trailing={
                      <CategorySpark
                        totals={months[category.id] ?? [0, 0]}
                        color={category.color}
                      />
                    }
                  />
                ))}
              </ListCard>
            </View>
          ) : null}

          {hasOwn ? null : (
            <Press
              testID={tid('activity', 'categories', 'make-one')}
              onPress={create}
              pressedClassName="bg-sand-light"
              className="flex-row items-center gap-2 rounded-tile border-[1.5px] border-dashed border-hairline px-4 py-3.5"
            >
              <IconSymbol name="plus" size={20} color={tokens.foreground} />
              <Text className="min-w-0 flex-1 text-[15px] leading-[21px] font-display-semibold text-foreground">
                {"Make one for anything the presets don't fit"}
              </Text>
            </Press>
          )}
        </PageScroll>
      )}
    </Page>
  );
}

function ReorderList({
  categories,
  onArrange,
}: {
  categories: CategoryListRow[];
  onArrange: (list: { id: string; hidden: boolean }[]) => void;
}) {
  const tokens = useThemeTokens();
  const hiddenOf = new Map(categories.map((category) => [category.id, category.hidden]));
  const ids = categories.map((category) => category.id);
  const save = (order: string[], flip?: string) =>
    onArrange(order.map((id) => ({ id, hidden: id === flip ? !hiddenOf.get(id) : (hiddenOf.get(id) ?? false) })));
  const reorder = useReorder({
    ids,
    step: ROW,
    axis: 'y',
    start: 'handle',
    liftScale: 1.02,
    dim: false,
    liftColor: tokens.card,
    gestureId: (id) => tid('activity', 'categories', 'row', id, 'handle'),
    onMove: (order) => save(order),
  });
  return (
    <View
      className="rounded-[26px] bg-card"
      style={{ height: categories.length * ROW }}
    >
      {categories.map((category, index) => (
        <ReorderItem
          key={category.id}
          reorder={reorder}
          id={category.id}
          index={index}
        >
          <ReorderRow
            category={category}
            onStep={(by) => save(moveCategory(ids, category.id, index + by))}
            onToggle={() => save(ids, category.id)}
          />
        </ReorderItem>
      ))}
    </View>
  );
}

function ReorderRow({
  category,
  onStep,
  onToggle,
}: {
  category: CategoryListRow;
  onStep: (by: number) => void;
  onToggle: () => void;
}) {
  const tokens = useThemeTokens();
  return (
    <View
      className="flex-row items-center gap-2 pl-1 pr-1"
      style={{ height: ROW }}
    >
      <ReorderHandle>
        <View
          testID={tid('activity', 'categories', 'row', category.id, 'handle')}
          accessible
          accessibilityLabel={`Move ${category.name}`}
          accessibilityActions={[
            { name: 'decrement', label: 'Move up' },
            { name: 'increment', label: 'Move down' },
          ]}
          onAccessibilityAction={(event) =>
            onStep(event.nativeEvent.actionName === 'increment' ? 1 : -1)
          }
          className="h-11 w-11 items-center justify-center"
        >
          <IconSymbol
            name="drag"
            size={22}
            color={tokens.muted}
          />
        </View>
      </ReorderHandle>
      <View
        className="flex-1 flex-row items-center gap-3.5"
        style={{ opacity: category.hidden ? 0.45 : 1 }}
      >
        <Bubble category={category} />
        <Text
          variant="rowTitle"
          className="min-w-0 flex-1 text-foreground"
          numberOfLines={1}
        >
          {category.name}
        </Text>
      </View>
      <Press
        testID={tid('activity', 'categories', 'row', category.id, 'hide')}
        accessibilityRole="switch"
        accessibilityState={{ checked: !category.hidden }}
        accessibilityLabel={`Show ${category.name} in pickers`}
        onPress={onToggle}
        pressedClassName="bg-sand"
        className="h-11 w-11 items-center justify-center rounded-full"
      >
        <IconSymbol
          name={category.hidden ? 'eye-off-outline' : 'eye-outline'}
          size={22}
          color={category.hidden ? tokens.muted : tokens.foreground}
        />
      </Press>
    </View>
  );
}
