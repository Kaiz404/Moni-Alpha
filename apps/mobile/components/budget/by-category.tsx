import type { MinorAmount } from '@repo/types';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { openSpending } from '@/components/budget/open-spending';
import { ReportRow } from '@/components/budget/report-row';
import { BudgetRing } from '@/components/budget/ring';
import { useGuideBar } from '@/components/onboarding/use-guide';
import { Button } from '@/components/ui/button';
import { EmptyTile } from '@/components/ui/empty-tile';
import { ListCard } from '@/components/ui/list-card';
import { Text } from '@/components/ui/text';
import {
  budgetNote,
  formatMoney,
  type BudgetNote,
  type CategorySpend,
  type MoneyMonth,
  type ReportCategory,
} from '@repo/core';
import { tid } from '@/lib/test-ids';

type CategoryLine = ReportCategory & { budgetMinor: MinorAmount | null };

const amountTone: Record<BudgetNote['tone'], string> = {
  plain: 'text-foreground',
  quiet: 'text-foreground',
  near: 'text-state-attention',
  over: 'text-over',
};

/** Every category spent in this month or budgeted, most spent first. */
function categoryLines(
  spent: readonly ReportCategory[],
  budgeted: readonly CategorySpend[],
): CategoryLine[] {
  const budgets = new Map(
    budgeted.map((spend) => [spend.categoryId, spend.budgetMinor]),
  );
  const listed = new Set(spent.map((row) => row.categoryId));
  return [
    ...spent.map((row) => ({
      ...row,
      budgetMinor: row.categoryId
        ? (budgets.get(row.categoryId) ?? null)
        : null,
    })),
    ...budgeted
      .filter((spend) => !listed.has(spend.categoryId))
      .map(({ categoryId, name, icon, color, spentMinor, budgetMinor }) => ({
        categoryId,
        name,
        icon,
        color,
        spentMinor,
        budgetMinor,
      })),
  ].sort((a, b) => b.spentMinor - a.spentMinor || a.name.localeCompare(b.name));
}

/**
 * "By category" on the Budget tab: one row per category, its bubble wearing
 * its budget ring, what is left of a budget or what was spent without one.
 */
export function ByCategory({
  spent,
  budget,
  emptyBody,
}: {
  spent: readonly ReportCategory[];
  budget: MoneyMonth;
  /** Why setting budgets helps, from the user's own months. */
  emptyBody: string;
}) {
  const { currency, month } = budget;
  const lines = useMemo(
    () => categoryLines(spent, budget.budgeted),
    [spent, budget.budgeted],
  );
  const openEdit = () => router.push('/budget/edit');
  // The tour's stop on Budget points at nothing to tap, and its bar would cover this button; the
  // line that asks to set one goes with it.
  const guided = useGuideBar('budget') !== null;

  if (!lines.length)
    return (
      <EmptyTile
        // The guide bar's cat is on screen; one cat per screen (rule V8).
        mood={guided ? undefined : 'thinking'}
        title="No budgets yet"
        body={guided ? undefined : emptyBody}
        action={
          guided
            ? undefined
            : {
                testID: tid('budget', 'set-budgets'),
                label: 'Set budgets',
                icon: 'plus',
                onPress: openEdit,
              }
        }
      />
    );

  return (
    <View className="gap-2">
      <View className="min-h-11 flex-row items-center justify-between">
        <Text
          variant="sectionTitle"
          className="text-foreground"
          accessibilityRole="header"
        >
          By category
        </Text>
        <Button
          testID={tid('budget', 'edit-budgets')}
          variant="tertiary"
          label="Edit"
          icon="chevron-right"
          accessibilityLabel="Edit budgets"
          className="-mr-3.5"
          onPress={openEdit}
        />
      </View>
      <ListCard>
        {lines.map((line) => {
          const note = budgetNote(line.spentMinor, line.budgetMinor, currency);
          const budgeted = line.budgetMinor !== null;
          const categoryId = line.categoryId;
          return (
            <ReportRow
              key={categoryId ?? 'none'}
              testID={tid('budget', 'by-category', categoryId ?? 'none')}
              icon={line.icon}
              color={line.color}
              lead={
                <BudgetRing
                  icon={line.icon}
                  color={line.color}
                  note={note}
                />
              }
              title={line.name}
              amount={
                budgeted ? note.label : formatMoney(line.spentMinor, currency)
              }
              amountClassName={budgeted ? amountTone[note.tone] : undefined}
              hint={categoryId ? 'Opens this category' : undefined}
              onPress={() =>
                categoryId
                  ? router.push({
                      pathname: '/budget/[categoryId]',
                      params: { categoryId, month },
                    })
                  : openSpending({ kind: 'category', categoryId: null }, month)
              }
            />
          );
        })}
      </ListCard>
    </View>
  );
}
