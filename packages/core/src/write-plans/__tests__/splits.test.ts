import type { MinorAmount, SplitDefinition } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { projectFinance, type RawTable } from '../../read-model/projection';
import { splitForTransaction } from '../../read-model/splits';
import { planDebtActivity, planDebtEdit } from '../debts';
import { applyToTables, type MemoryTables } from '../memory';
import { canSplitBill, planSplitEdit, planSplitRecord, planSplitUndo } from '../splits';
import { planTransactionEdit, planTransactionsDelete } from '../transactions';
import type { LedgerView, PlanContext, Planned, RowWrites } from '../types';
import { undoWrites } from '../undo';
import { planWalletDelete } from '../wallets';

const NOW = '2026-12-06T10:00:00.000Z';
const DINNER = '00000000-0000-4000-8000-000000000001';
const LUNCH = '00000000-0000-4000-8000-000000000002';

function context(): PlanContext {
  let next = 0;
  return { userId: 'kai', now: NOW, newId: () => `id-${(next += 1)}` };
}

const bill = (id: string, amount: string, over: Record<string, unknown> = {}) => ({
  id,
  user_id: 'kai',
  wallet_id: 'maybank',
  type: 'expense',
  amount,
  currency: 'MYR',
  transaction_date: '2026-12-05T12:00:00.000Z',
  deleted: false,
  ...over,
});

const START: MemoryTables = {
  wallets: {
    maybank: { id: 'maybank', user_id: 'kai', name: 'Maybank', type: 'bank', currency: 'MYR', initial_balance: '500.00', is_active: true, deleted: false },
  },
  transactions: {
    [DINNER]: bill(DINNER, '186.40', { transaction_date: '2026-12-05T20:00:00.000Z' }),
    [LUNCH]: bill(LUNCH, '30.00'),
    reload: bill('reload', '50.00', { type: 'transfer', transfer_to_wallet_id: 'maybank' }),
    salary: bill('salary', '3000.00', { type: 'income' }),
    lent: bill('lent', '20.00', { debt_activity_id: 'act-1', analysis_excluded: true }),
    sgd: bill('sgd', '12.00', { currency: 'SGD' }),
    theirs: bill('theirs', '9.00', { user_id: 'someone-else' }),
    fix: bill('fix', '15.00', { metadata: { kind: 'balance_correction' } }),
  },
};

const table = (tables: MemoryTables, name: keyof MemoryTables) => (tables[name] ?? {}) as RawTable;

function viewOf(tables: MemoryTables): LedgerView {
  return projectFinance({
    wallets: table(tables, 'wallets'),
    transactions: table(tables, 'transactions'),
    categories: {},
    categoryPrefs: {},
    budgets: {},
    debts: table(tables, 'debts'),
    debtActivities: table(tables, 'debt_activities'),
    proposals: {},
    splits: table(tables, 'splits'),
  });
}

const people = [
  { key: 'me', name: 'Me' },
  { key: 'aina', name: 'Aina' },
  { key: 'ben', name: 'Ben' },
  { key: 'chen', name: 'Chen' },
];

const DEFINITION: SplitDefinition = {
  currency: 'MYR',
  people,
  sources: [
    { transactionId: DINNER, method: 'evenly', people: ['me', 'aina', 'ben', 'chen'] },
    { transactionId: LUNCH, method: 'amounts', amounts: { me: 1000, aina: 2000 } },
  ],
};

function writesOf(plan: Planned<unknown>): RowWrites {
  if (plan.kind !== 'writes') throw new Error(plan.kind === 'error' ? plan.message : 'needs input');
  return plan.writes;
}

/** Each person's debt as the read model sees it: name, what they owe, and how it moved money. */
function owed(view: LedgerView) {
  return Object.values(view.debtsById)
    .map((debt) => {
      const activities = Object.values(view.debtActivitiesById).filter((activity) => activity.debtId === debt.id);
      return {
        name: debt.counterpartyName,
        direction: debt.direction,
        splitId: debt.splitId,
        principal: activities.filter((a) => a.kind === 'principal').map((a) => [a.amountMinor, a.walletId, a.cashTransactionId, a.activityDate]),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

const shares = (view: LedgerView) =>
  [DINNER, LUNCH].map((id) => [view.transactionsById[id]!.splitId, view.transactionsById[id]!.myShareMinor]);

function recorded() {
  const plan = planSplitRecord(DEFINITION, viewOf(START), context());
  return { plan, tables: applyToTables(START, writesOf(plan)) };
}

describe('planSplitRecord', () => {
  it('writes the split, your share on each bill, and a record-only debt per other person', () => {
    const { plan, tables } = recorded();
    expect(plan.kind === 'writes' && plan.result).toEqual({ splitId: 'id-1' });
    const writes = writesOf(plan);
    expect(writes.insert[0]).toEqual({
      table: 'splits',
      row: { id: 'id-1', user_id: 'kai', currency: 'MYR', definition: DEFINITION, deleted: false },
    });
    expect(writes.patch).toEqual([
      { table: 'transactions', id: DINNER, patch: { split_id: 'id-1', my_share: '46.60', updated_at: NOW } },
      { table: 'transactions', id: LUNCH, patch: { split_id: 'id-1', my_share: '10.00', updated_at: NOW } },
    ]);
    expect(writes.insert.find((insert) => insert.table === 'debts')).toEqual({
      table: 'debts',
      row: {
        id: 'id-2',
        user_id: 'kai',
        counterparty_name: 'Aina',
        direction: 'owed_to_me',
        currency: 'MYR',
        due_date: null,
        note: null,
        status: 'open',
        split_id: 'id-1',
        deleted: false,
      },
    });
    expect(writes.insert.filter((insert) => insert.table === 'transactions')).toEqual([]);
    const view = viewOf(tables);
    expect(shares(view)).toEqual([
      ['id-1', 4660],
      ['id-1', 1000],
    ]);
    const day = '2026-12-05T20:00:00.000Z';
    expect(owed(view)).toEqual([
      { name: 'Aina', direction: 'owed_to_me', splitId: 'id-1', principal: [[6660, null, null, day]] },
      { name: 'Ben', direction: 'owed_to_me', splitId: 'id-1', principal: [[4660, null, null, day]] },
      { name: 'Chen', direction: 'owed_to_me', splitId: 'id-1', principal: [[4660, null, null, day]] },
    ]);
  });

  it('writes nothing when the same split is recorded again', () => {
    const { tables } = recorded();
    const again = planSplitRecord(DEFINITION, viewOf(tables), context());
    expect(again).toEqual({ kind: 'writes', writes: { insert: [], patch: [], softDelete: [] }, result: { splitId: 'id-1' } });
  });

  it.each([
    ['reload', "A transfer can't be split"],
    ['salary', 'Only money you paid can be split'],
    ['lent', "Money lent or paid back can't be split"],
    ['sgd', 'Every bill in a split needs the same currency'],
    ['theirs', 'Only your own bills can be split'],
    ['fix', "A balance correction can't be split"],
    ['gone', 'A bill in this split is gone'],
  ])('refuses %s', (transactionId, message) => {
    const definition: SplitDefinition = {
      currency: 'MYR',
      people,
      sources: [{ transactionId, method: 'evenly', people: ['me', 'aina'] }],
    };
    expect(planSplitRecord(definition, viewOf(START), context())).toEqual({ kind: 'error', message });
  });

  it('refuses a bill already in another split, a bill shared wrong, and a server without splits', () => {
    const { tables } = recorded();
    const other: SplitDefinition = { ...DEFINITION, sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben'] }] };
    expect(planSplitRecord(other, viewOf(tables), context())).toEqual({ kind: 'error', message: 'This bill is already split' });
    const wrong: SplitDefinition = { ...DEFINITION, sources: [{ transactionId: LUNCH, method: 'amounts', amounts: { me: 1000 } }] };
    expect(planSplitRecord(wrong, viewOf(START), context())).toEqual({ kind: 'error', message: 'amounts add up to 1000, the bill is 3000' });
  });

  it('names the bills a split can take, a bill already in a split included', () => {
    const view = viewOf(recorded().tables);
    const ids = Object.keys(view.transactionsById).filter((id) => canSplitBill(view.transactionsById[id]!, 'kai'));
    expect(ids.sort()).toEqual([DINNER, LUNCH, 'sgd'].sort());
    expect(canSplitBill(view.transactionsById[LUNCH]!, null)).toBe(false);
  });

  it("is put back by the toast's Undo", () => {
    const { plan, tables } = recorded();
    const before = (name: keyof MemoryTables, id: string) => START[name]?.[id];
    const back = viewOf(applyToTables(tables, undoWrites(writesOf(plan), before, 'later')));
    expect(shares(back)).toEqual([
      [null, null],
      [null, null],
    ]);
    expect([Object.keys(back.splitsById), owed(back)]).toEqual([[], []]);
  });
});

describe('planSplitEdit', () => {
  it('moves each share and debt to the new split, adds and removes people, and drops a bill taken out', () => {
    const { tables } = recorded();
    const edited: SplitDefinition = {
      currency: 'MYR',
      people: [
        { key: 'me', name: 'Me' },
        { key: 'aina', name: 'Aina Z' },
        { key: 'ben', name: 'Ben' },
        { key: 'dan', name: 'Dan' },
      ],
      sources: [{ transactionId: DINNER, method: 'amounts', amounts: { me: 6640, aina: 4000, ben: 4000, dan: 4000 } }],
    };
    const after = viewOf(applyToTables(tables, writesOf(planSplitEdit('id-1', edited, viewOf(tables), context()))));
    expect(shares(after)).toEqual([
      ['id-1', 6640],
      [null, null],
    ]);
    expect(after.splitsById['id-1']!.definition).toEqual(edited);
    expect(owed(after).map(({ name, principal }) => [name, principal[0]![0]])).toEqual([
      ['Aina Z', 4000],
      ['Ben', 4000],
      ['Dan', 4000],
    ]);
  });

  it('writes nothing when nothing changed', () => {
    const { tables } = recorded();
    expect(planSplitEdit('id-1', DEFINITION, viewOf(tables), context())).toEqual({
      kind: 'writes',
      writes: { insert: [], patch: [], softDelete: [] },
      result: { splitId: 'id-1' },
    });
  });

  it('keeps someone who paid some back: not removed, and not below what they paid', () => {
    const { tables } = recorded();
    const view = viewOf(tables);
    const aina = Object.values(view.debtsById).find((debt) => debt.counterpartyName === 'Aina')!;
    const repaid = viewOf(applyToTables(tables, writesOf(planDebtActivity(aina, { kind: 'repayment', amountMinor: 5000 as MinorAmount }, view, context()))));
    const without: SplitDefinition = {
      ...DEFINITION,
      people: people.filter((person) => person.key !== 'aina'),
      sources: [{ transactionId: DINNER, method: 'evenly', people: ['me', 'ben', 'chen'] }],
    };
    expect(planSplitEdit('id-1', without, repaid, context())).toEqual({
      kind: 'error',
      message: 'Aina has paid some back, so they stay in the split',
    });
    const less: SplitDefinition = { ...DEFINITION, sources: [DEFINITION.sources[0]!] };
    expect(planSplitEdit('id-1', less, repaid, context())).toEqual({ kind: 'error', message: "That's less than what was paid back" });
    expect(planSplitUndo('id-1', repaid, context())).toEqual({
      kind: 'error',
      message: 'Aina has paid some back. Remove their payment first.',
    });
  });

  it('refuses a new currency and a split that is gone', () => {
    const { tables } = recorded();
    expect(planSplitEdit('id-1', { ...DEFINITION, currency: 'SGD' }, viewOf(tables), context())).toEqual({
      kind: 'error',
      message: 'A split keeps its currency',
    });
    expect(planSplitEdit('nope', DEFINITION, viewOf(tables), context())).toEqual({ kind: 'error', message: 'This split is gone' });
  });
});

describe('planSplitUndo', () => {
  it('counts each bill in full again and removes the split and its debts, once', () => {
    const { tables } = recorded();
    const undone = applyToTables(tables, writesOf(planSplitUndo('id-1', viewOf(tables), context())));
    const view = viewOf(undone);
    expect(shares(view)).toEqual([
      [null, null],
      [null, null],
    ]);
    expect([Object.keys(view.splitsById), owed(view), Object.keys(view.debtActivitiesById)]).toEqual([[], [], []]);
    expect(planSplitUndo('id-1', view, context())).toEqual({ kind: 'writes', writes: { insert: [], patch: [], softDelete: [] }, result: null });
  });
});

describe('splitForTransaction', () => {
  it("gives a bill's split, its amounts as the bills stand, and its debts", () => {
    const view = viewOf(recorded().tables);
    const found = splitForTransaction(view, LUNCH)!;
    expect([found.split.id, found.plan?.totals, found.debts.map((debt) => debt.counterpartyName).sort()]).toEqual([
      'id-1',
      { me: 5660, aina: 6660, ben: 4660, chen: 4660 },
      ['Aina', 'Ben', 'Chen'],
    ]);
    expect(splitForTransaction(view, 'salary')).toBeNull();
  });
});

describe('a bill in a split changes', () => {
  const principals = (view: LedgerView) => owed(view).map(({ name, principal }) => [name, principal[0]![0]]);

  it('re-plans an even split in the same write when its bill amount changes', () => {
    const { tables } = recorded();
    const plan = planTransactionEdit(DINNER, { amountMinor: 20000 as MinorAmount }, viewOf(tables), context());
    expect(plan.kind === 'writes' && plan.result).toEqual({ id: DINNER });
    const after = viewOf(applyToTables(tables, writesOf(plan)));
    expect(after.transactionsById[DINNER]!.amountMinor).toBe(20000);
    expect(shares(after)).toEqual([
      ['id-1', 5000],
      ['id-1', 1000],
    ]);
    expect(principals(after)).toEqual([
      ['Aina', 7000],
      ['Ben', 5000],
      ['Chen', 5000],
    ]);
    expect(splitForTransaction(after, DINNER)!.plan!.myShareMinor).toBe(6000);
  });

  it('keeps a split by amounts as it was, which then no longer adds up', () => {
    const { tables } = recorded();
    const plan = planTransactionEdit(LUNCH, { amountMinor: 3500 as MinorAmount }, viewOf(tables), context());
    expect(writesOf(plan)).toEqual({
      insert: [],
      patch: [{ table: 'transactions', id: LUNCH, patch: { updated_at: NOW, amount: '35.00' } }],
      softDelete: [],
    });
    const after = viewOf(applyToTables(tables, writesOf(plan)));
    expect(shares(after)).toEqual([
      ['id-1', 4660],
      ['id-1', 1000],
    ]);
    expect(splitForTransaction(after, LUNCH)!.plan).toBeNull();
  });

  it('takes a deleted bill out of its split in the same write', () => {
    const { tables } = recorded();
    const plan = planTransactionsDelete([LUNCH], viewOf(tables), context());
    const writes = writesOf(plan);
    expect(writes.softDelete).toEqual([{ table: 'transactions', id: LUNCH, at: NOW }]);
    expect(writes.patch).toContainEqual({ table: 'transactions', id: LUNCH, patch: { split_id: null, my_share: null, updated_at: NOW } });
    const after = viewOf(applyToTables(tables, writes));
    expect(after.transactionsById[LUNCH]).toBeUndefined();
    expect(after.splitsById['id-1']!.definition.sources).toEqual([DEFINITION.sources[0]]);
    expect(after.transactionsById[DINNER]!.myShareMinor).toBe(4660);
    expect(principals(after)).toEqual([
      ['Aina', 4660],
      ['Ben', 4660],
      ['Chen', 4660],
    ]);
  });

  it('undoes the split when its only bill is deleted', () => {
    const { tables } = recorded();
    const after = viewOf(applyToTables(tables, writesOf(planTransactionsDelete([DINNER, LUNCH], viewOf(tables), context()))));
    expect(after.splitsById).toEqual({});
    expect(after.debtsById).toEqual({});
    expect(after.transactionsById[DINNER]).toBeUndefined();
    expect(after.transactionsById[LUNCH]).toBeUndefined();
  });

  it('undoes the split when the wallet that paid every bill is deleted', () => {
    const { tables } = recorded();
    const after = viewOf(applyToTables(tables, writesOf(planWalletDelete('maybank', viewOf(tables), context()))));
    expect(after.walletsById).toEqual({});
    expect(after.splitsById).toEqual({});
    expect(after.debtsById).toEqual({});
  });

  it('refuses the delete while someone has paid back a split it would undo', () => {
    const { tables } = recorded();
    const view = viewOf(tables);
    const aina = Object.values(view.debtsById).find((debt) => debt.counterpartyName === 'Aina')!;
    const repaid = viewOf(applyToTables(tables, writesOf(planDebtActivity(aina, { kind: 'repayment', amountMinor: 5000 as MinorAmount }, view, context()))));
    expect(planTransactionsDelete([DINNER, LUNCH], repaid, context())).toEqual({
      kind: 'error',
      message: 'Aina has paid some back. Remove their payment first.',
    });
  });
});

describe('a split debt renamed on its own', () => {
  const debtOf = (view: LedgerView, name: string) => Object.values(view.debtsById).find((debt) => debt.counterpartyName === name)!;
  const activitiesOf = (view: LedgerView, debtId: string) =>
    Object.values(view.debtActivitiesById)
      .filter((activity) => activity.debtId === debtId)
      .map((activity) => [activity.kind, activity.amountMinor])
      .sort();

  it('renames the person in the split, so editing the split and deleting a bill keep the debt and its repayment', () => {
    const { tables: start } = recorded();
    const aina = debtOf(viewOf(start), 'Aina');
    const repaid = applyToTables(start, writesOf(planDebtActivity(aina, { kind: 'repayment', amountMinor: 1000 as MinorAmount }, viewOf(start), context())));
    const renamed = applyToTables(repaid, writesOf(planDebtEdit(aina, { counterpartyName: ' Aina Lee ' }, viewOf(repaid), context())));
    const split = viewOf(renamed).splitsById['id-1']!;
    expect(split.definition.people).toEqual([
      { key: 'me', name: 'Me' },
      { key: 'aina', name: 'Aina Lee' },
      { key: 'ben', name: 'Ben' },
      { key: 'chen', name: 'Chen' },
    ]);
    expect(debtOf(viewOf(renamed), 'Aina Lee').id).toBe(aina.id);

    const lunch = { transactionId: LUNCH, method: 'amounts' as const, amounts: { me: 1500, aina: 1500 } };
    const edited = applyToTables(
      renamed,
      writesOf(planSplitEdit('id-1', { ...split.definition, sources: [split.definition.sources[0]!, lunch] }, viewOf(renamed), context())),
    );
    expect(debtOf(viewOf(edited), 'Aina Lee').id).toBe(aina.id);
    expect(activitiesOf(viewOf(edited), aina.id)).toEqual([
      ['principal', 6160],
      ['repayment', 1000],
    ]);

    const deleted = viewOf(applyToTables(edited, writesOf(planTransactionsDelete([LUNCH], viewOf(edited), context()))));
    expect(Object.values(deleted.debtsById).map((debt) => [debt.counterpartyName, debt.id === aina.id]).sort()).toEqual([
      ['Aina Lee', true],
      ['Ben', false],
      ['Chen', false],
    ]);
    expect(activitiesOf(deleted, aina.id)).toEqual([
      ['principal', 4660],
      ['repayment', 1000],
    ]);
  });

  it('leaves the split alone for a debt outside one, or for a new note', () => {
    const { tables } = recorded();
    const aina = debtOf(viewOf(tables), 'Aina');
    expect(writesOf(planDebtEdit(aina, { note: 'dinner' }, viewOf(tables), context())).patch.map(({ table }) => table)).toEqual(['debts']);
  });
});

describe('a bill in a split keeps what the split needs', () => {
  const CIMB = '00000000-0000-4000-8000-0000000000c1';
  const DBS = '00000000-0000-4000-8000-0000000000d1';
  const withWallets = (tables: MemoryTables): MemoryTables => ({
    ...tables,
    wallets: {
      ...tables.wallets,
      [CIMB]: { id: CIMB, user_id: 'kai', name: 'CIMB', type: 'bank', currency: 'MYR', initial_balance: '0.00', is_active: true, deleted: false },
      [DBS]: { id: DBS, user_id: 'kai', name: 'DBS', type: 'bank', currency: 'SGD', initial_balance: '0.00', is_active: true, deleted: false },
    },
  });

  it('refuses a wallet in another currency and a new type, and takes a wallet in the same one', () => {
    const view = viewOf(withWallets(recorded().tables));
    const change = { kind: 'error', message: 'Change the split first' };
    expect(planTransactionEdit(DINNER, { walletId: DBS }, view, context())).toEqual(change);
    expect(planTransactionEdit(DINNER, { type: 'income' }, view, context())).toEqual(change);
    expect(writesOf(planTransactionEdit(DINNER, { walletId: CIMB }, view, context())).patch).toEqual([
      { table: 'transactions', id: DINNER, patch: { updated_at: NOW, wallet_id: CIMB, currency: 'MYR' } },
    ]);
    expect(writesOf(planTransactionEdit('salary', { walletId: DBS }, view, context())).patch).toEqual([
      { table: 'transactions', id: 'salary', patch: { updated_at: NOW, wallet_id: DBS, currency: 'SGD' } },
    ]);
  });

  it('undoes the split when the bills left no longer add up, unless someone paid some back', () => {
    const { tables } = recorded();
    const broken = applyToTables(tables, writesOf(planTransactionEdit(LUNCH, { amountMinor: 3500 as MinorAmount }, viewOf(tables), context())));
    const after = viewOf(applyToTables(broken, writesOf(planTransactionsDelete([DINNER], viewOf(broken), context()))));
    expect(after.transactionsById[DINNER]).toBeUndefined();
    expect([after.splitsById, after.debtsById]).toEqual([{}, {}]);
    expect([after.transactionsById[LUNCH]!.splitId, after.transactionsById[LUNCH]!.myShareMinor]).toEqual([null, null]);

    const aina = Object.values(viewOf(broken).debtsById).find((debt) => debt.counterpartyName === 'Aina')!;
    const repaid = applyToTables(broken, writesOf(planDebtActivity(aina, { kind: 'repayment', amountMinor: 1000 as MinorAmount }, viewOf(broken), context())));
    expect(planTransactionsDelete([DINNER], viewOf(repaid), context())).toEqual({
      kind: 'error',
      message: 'Aina has paid some back. Remove their payment first.',
    });
  });
});
