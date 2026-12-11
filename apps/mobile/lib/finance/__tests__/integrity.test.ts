import { repairFinanceIntegrity } from '../integrity';

jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    wallets$: observable({}),
    debts$: observable({}),
    debtActivities$: observable({}),
    transactions$: observable({}),
    categoryBudgets$: observable({}),
    proposedTransactions$: observable({}),
  };
});

const store = jest.requireMock('@/lib/store');
const OLD = '2026-01-01T00:00:00.000Z';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-12T08:00:00.000Z') });
  store.wallets$.set({
    sgd: { id: 'sgd', currency: 'sgd', initial_balance: '10.00' },
    usd: { id: 'usd', currency: 'USD', initial_balance: 'not money' },
    gone: { id: 'gone', currency: 'JPY', initial_balance: '0', deleted: true },
  });
  store.debts$.set({
    noCurrency: { id: 'noCurrency', currency: null, updated_at: OLD },
    valid: { id: 'valid', currency: 'MYR', updated_at: OLD },
    noWallet: { id: 'noWallet', currency: 'rm', updated_at: OLD },
    pastDeletedWallet: { id: 'pastDeletedWallet', currency: '', updated_at: OLD },
    deletedActivityOnly: { id: 'deletedActivityOnly', currency: null, updated_at: OLD },
    deleted: { id: 'deleted', currency: null, updated_at: OLD, deleted: true },
  });
  store.debtActivities$.set({
    a1: { id: 'a1', debt_id: 'noCurrency', wallet_id: null, amount: '5.00' },
    a2: { id: 'a2', debt_id: 'noCurrency', wallet_id: 'sgd', amount: '5.00' },
    a3: { id: 'a3', debt_id: 'noCurrency', wallet_id: 'usd', amount: '5.00' },
    a4: { id: 'a4', debt_id: 'valid', wallet_id: 'usd', amount: '5.00' },
    a5: { id: 'a5', debt_id: 'noWallet', wallet_id: null, amount: '5.00' },
    a6: { id: 'a6', debt_id: 'pastDeletedWallet', wallet_id: 'gone', amount: '5.00' },
    a7: { id: 'a7', debt_id: 'pastDeletedWallet', wallet_id: 'usd', amount: '5.00' },
    a8: { id: 'a8', debt_id: 'deletedActivityOnly', wallet_id: 'sgd', amount: '5.00', deleted: true },
    a9: { id: 'a9', debt_id: 'deleted', wallet_id: 'sgd', amount: '5.00' },
  });
});

afterEach(() => jest.useRealTimers());

describe('repairFinanceIntegrity', () => {
  it("gives a debt with no ISO currency its first live cash wallet's currency, and leaves every other debt alone", () => {
    repairFinanceIntegrity();

    expect(store.debts$.peek()).toEqual({
      noCurrency: { id: 'noCurrency', currency: 'SGD', updated_at: '2026-12-12T08:00:00.000Z' },
      valid: { id: 'valid', currency: 'MYR', updated_at: OLD },
      noWallet: { id: 'noWallet', currency: 'rm', updated_at: OLD },
      pastDeletedWallet: {
        id: 'pastDeletedWallet',
        currency: 'USD',
        updated_at: '2026-12-12T08:00:00.000Z',
      },
      deletedActivityOnly: { id: 'deletedActivityOnly', currency: null, updated_at: OLD },
      deleted: { id: 'deleted', currency: null, updated_at: OLD, deleted: true },
    });
  });

  it('changes nothing on a second run', () => {
    repairFinanceIntegrity();
    const once = store.debts$.peek();
    jest.setSystemTime(new Date('2026-12-13T08:00:00.000Z'));
    repairFinanceIntegrity();

    expect(store.debts$.peek()).toEqual(once);
  });
});
