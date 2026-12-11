/**
 * Times `projectFinance` on a generated ledger and prints a digest of its output,
 * so two revisions can be compared for both speed and identical results.
 *
 *   pnpm --filter @repo/core bench:projection [rows] [runs]
 */
import { createHash } from 'node:crypto';
import { projectFinance, type RawFinanceTables, type RawTable } from '../src/read-model/projection';

const rows = Number(process.argv[2] ?? 6000);
const runs = Number(process.argv[3] ?? 15);
const user = '00000000-0000-4000-8000-000000000001';
const walletCount = 4;
const debtCount = 5;

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rows keyed in random order over two years, a third of them sharing an exact timestamp, one in twelve a transfer. */
function ledger(count: number): RawFinanceTables {
  const random = mulberry32(20261212);
  const start = Date.UTC(2025, 0, 1);
  const stamp = () => {
    const day = Math.floor(random() * 730);
    const withinDay = random() < 0.33 ? 0 : Math.floor(random() * 86_400) * 1000;
    return new Date(start + day * 86_400_000 + withinDay).toISOString();
  };
  const wallets: RawTable = {};
  for (let w = 0; w < walletCount; w += 1) {
    wallets[`w${w}`] = {
      user_id: user,
      name: `Wallet ${w}`,
      type: 'bank',
      currency: 'MYR',
      initial_balance: '0',
      color: '#000000',
      icon: 'wallet',
      is_active: true,
      display_order: w,
      created_at: '2025-01-01T00:00:00.000Z',
      updated_at: '2025-01-01T00:00:00.000Z',
    };
  }
  const transactions: RawTable = {};
  for (let i = 0; i < count; i += 1) {
    const date = stamp();
    const wallet = Math.floor(random() * walletCount);
    const transfer = random() < 1 / 12;
    transactions[`t${i}`] = {
      user_id: user,
      wallet_id: `w${wallet}`,
      type: transfer ? 'transfer' : 'expense',
      transfer_to_wallet_id: transfer ? `w${(wallet + 1) % walletCount}` : null,
      amount: '12.34',
      currency: 'MYR',
      transaction_date: date,
      category_id: null,
      merchant: 'Shop',
      created_at: date,
      updated_at: date,
    };
  }
  const debts: RawTable = {};
  for (let d = 0; d < debtCount; d += 1) {
    debts[`d${d}`] = {
      user_id: user,
      counterparty_name: `Person ${d}`,
      direction: 'owed_to_me',
      currency: 'MYR',
      status: 'open',
      created_at: '2025-01-01T00:00:00.000Z',
      updated_at: '2025-01-01T00:00:00.000Z',
    };
  }
  const debtActivities: RawTable = {};
  for (let i = 0; i < Math.floor(count / 20); i += 1) {
    const date = stamp();
    debtActivities[`a${i}`] = {
      user_id: user,
      debt_id: `d${Math.floor(random() * debtCount)}`,
      kind: 'repayment',
      amount: '5.00',
      activity_date: date,
      created_at: date,
      updated_at: date,
    };
  }
  return {
    wallets,
    transactions,
    categories: {},
    categoryPrefs: {},
    budgets: {},
    debts,
    debtActivities,
    proposals: {},
    splits: {},
  };
}

const tables = ledger(rows);
const projection = projectFinance(tables);
projectFinance(tables);

const times: number[] = [];
for (let run = 0; run < runs; run += 1) {
  const started = performance.now();
  projectFinance(tables);
  times.push(performance.now() - started);
}
times.sort((a, b) => a - b);
const ms = (value: number) => `${value.toFixed(1)} ms`;

console.log(
  [
    `rows=${rows}`,
    `projected=${Object.keys(projection.transactionsById).length}`,
    `perWallet=${Object.values(projection.transactionsByWallet).map((ids) => ids.length).join('/')}`,
    `debtActivities=${Object.keys(projection.debtActivitiesById).length}`,
    `runs=${runs}`,
    `median=${ms(times[Math.floor(runs / 2)]!)}`,
    `min=${ms(times[0]!)}`,
    `max=${ms(times[runs - 1]!)}`,
    `digest=${createHash('sha256').update(JSON.stringify(projection)).digest('hex').slice(0, 16)}`,
  ].join(' '),
);
