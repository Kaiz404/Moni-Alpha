import { fireEvent, render, screen } from '@testing-library/react-native';
import type { CurrencyCode, MinorAmount } from '@repo/types';

import { categoryLedger, createCalendar, type FinanceCategory, type FinanceTransaction } from '@repo/core';

import { CategorySpendCard } from '../category-spend-card';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));

const currency = 'MYR' as CurrencyCode;
const now = new Date('2026-10-14T04:00:00Z');

function category(id: string, name: string): FinanceCategory {
  return { id, name, icon: 'food', color: '#FF7F70' } as FinanceCategory;
}

const categories = Object.fromEntries(
  ['food:Food', 'groceries:Groceries', 'shopping:Shopping', 'fun:Fun', 'health:Health', 'subs:Subscriptions', 'pets:Pets', 'gifts:Gifts'].map((pair) => {
    const [id, name] = pair.split(':') as [string, string];
    return [id, category(id, name)];
  }),
);

function spend(day: string, amount: number, categoryId: string): FinanceTransaction {
  return {
    id: `${day}-${categoryId}`,
    type: 'expense',
    currency,
    amountMinor: amount as MinorAmount,
    transactionDate: `${day}T04:00:00Z`,
    analysisExcluded: false,
    debtActivityId: null,
    balanceCorrection: false,
    categoryId,
  } as FinanceTransaction;
}

function renderCard(transactions: FinanceTransaction[]) {
  const ledger = categoryLedger({
    now,
    transactions,
    currency,
    calendar: createCalendar('Asia/Kuala_Lumpur'),
    categoryIds: Object.keys(categories),
  });
  return render(
    <CategorySpendCard
      ledger={ledger}
      categoriesById={categories}
      currency={currency}
    />,
  );
}

describe('CategorySpendCard', () => {
  it('opens on the whole 7 days, narrows to a tapped bar, and the x goes back', () => {
    renderCard([spend('2026-10-10', 5820, 'groceries'), spend('2026-10-10', 2310, 'food'), spend('2026-10-14', 1000, 'food')]);
    expect(screen.getByText('Last 7 days')).toBeTruthy();
    expect(screen.getByText('RM91.30')).toBeTruthy();

    fireEvent.press(screen.getByTestId('home.by-category.bar.2'));
    expect(screen.getByText('Sat 10 Oct')).toBeTruthy();
    expect(screen.getByText('RM81.30')).toBeTruthy();
    expect(screen.getByText('72%')).toBeTruthy();

    fireEvent.press(screen.getByTestId('home.by-category.clear'));
    expect(screen.getByText('Last 7 days')).toBeTruthy();
    expect(screen.queryByTestId('home.by-category.clear')).toBeNull();
  });

  it('a second tap on the picked bar goes back to the whole period', () => {
    renderCard([spend('2026-10-10', 5820, 'groceries')]);
    fireEvent.press(screen.getByTestId('home.by-category.bar.2'));
    fireEvent.press(screen.getByTestId('home.by-category.bar.2'));
    expect(screen.getByText('Last 7 days')).toBeTruthy();
  });

  it('lists six categories whole, and past six the top five and Other, which opens in place', () => {
    const eight = ['food', 'groceries', 'shopping', 'fun', 'health', 'subs', 'pets', 'gifts'].map((id, at) => spend('2026-10-13', 8000 - at * 500, id));
    renderCard(eight);
    expect(screen.getByText('Other, 3 more')).toBeTruthy();
    expect(screen.queryByText('Gifts')).toBeNull();
    fireEvent.press(screen.getByTestId('home.by-category.more'));
    expect(screen.getByText('Gifts')).toBeTruthy();
    expect(screen.getByText('Show less')).toBeTruthy();
  });

  it('says Nothing spent for a picked day with nothing in it', () => {
    renderCard([spend('2026-10-10', 5820, 'groceries')]);
    fireEvent.press(screen.getByTestId('home.by-category.bar.6'));
    expect(screen.getByText('Today, Wed 14 Oct')).toBeTruthy();
    expect(screen.getByText('Nothing spent')).toBeTruthy();
  });
});
