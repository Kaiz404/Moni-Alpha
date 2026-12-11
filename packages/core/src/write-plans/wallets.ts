import { minorToDecimal, type CreateWallet, type WalletFinish } from '@repo/types';

import { planTransactionsDelete } from './transactions';
import { planned, refused, type LedgerView, type PlanContext, type Planned } from './types';

/**
 * A new wallet holding its starting balance, confirmed as of now so the check-in waits a while. The
 * answer is its id. `displayOrder` places it in the user's list: `nextWalletOrder` puts it last.
 * Until the server has `wallets.finish`, a finish is left out: an unknown column fails the row's sync.
 */
export function planWalletCreate(
  wallet: CreateWallet,
  ctx: Pick<PlanContext, 'userId' | 'now' | 'newId' | 'isMigrated'>,
  displayOrder = 0,
): Planned<string> {
  const id = ctx.newId();
  return planned(
    {
      insert: [
        {
          table: 'wallets',
          row: {
            id,
            user_id: ctx.userId,
            name: wallet.name,
            type: wallet.type,
            currency: wallet.currency,
            initial_balance: minorToDecimal(wallet.initialBalanceMinor),
            color: wallet.color,
            icon: wallet.icon,
            card_style_id: wallet.cardStyleId,
            ...(wallet.finish && ctx.isMigrated('wallet_finish') ? { finish: wallet.finish } : {}),
            notification_package: wallet.notificationPackage ?? null,
            notification_app_label: wallet.notificationAppLabel ?? null,
            notification_account_hint: wallet.notificationAccountHint ?? null,
            balance_confirmed_at: ctx.now,
            is_active: true,
            display_order: displayOrder,
            deleted: false,
          },
        },
      ],
    },
    id,
  );
}

/**
 * A wallet goes with every transaction it holds, and each bill leaves its split as a deleted bill does;
 * a transfer into it from another wallet stays.
 */
export function planWalletDelete(walletId: string, view: LedgerView, ctx: PlanContext): Planned<null> {
  const ids = Object.values(view.transactionsById)
    .filter((row) => row.walletId === walletId)
    .map((row) => row.id);
  const rows = planTransactionsDelete(ids, view, ctx);
  if (rows.kind !== 'writes') return rows;
  return planned({ ...rows.writes, softDelete: [...rows.writes.softDelete, { table: 'wallets', id: walletId, at: ctx.now }] }, null);
}

export type WalletEdit = { name: string; type: CreateWallet['type']; color: string; icon: string; cardStyleId: string; finish: WalletFinish };

/**
 * Edit wallet's Save changes. A wallet keeps its currency, and its balance moves only by a correction.
 * The finish is written only when the user picked another one, so a finish this version reads as
 * Soft (a newer client wrote it) survives an edit, and only once the server has the column.
 */
export function planWalletEdit(
  walletId: string,
  edit: WalletEdit,
  view: Pick<LedgerView, 'walletsById'>,
  ctx: Pick<PlanContext, 'now' | 'isMigrated'>,
): Planned<null> {
  const wallet = view.walletsById[walletId];
  if (!wallet) return refused('Wallet not found');
  const finish = edit.finish !== wallet.finish && ctx.isMigrated('wallet_finish') ? { finish: edit.finish } : {};
  return planned(
    {
      patch: [
        {
          table: 'wallets',
          id: walletId,
          patch: { name: edit.name, type: edit.type, color: edit.color, icon: edit.icon, card_style_id: edit.cardStyleId, ...finish, updated_at: ctx.now },
        },
      ],
    },
    null,
  );
}

/** The display order that puts a new wallet after every wallet the user already arranged. */
export function nextWalletOrder(view: Pick<LedgerView, 'walletsById'>): number {
  return Object.values(view.walletsById).reduce((last, wallet) => Math.max(last, wallet.displayOrder + 1), 0);
}

/** Reorder: numbers the wallets in `order` from 0, writing only those whose place changed. */
export function planWalletOrder(
  order: readonly string[],
  view: Pick<LedgerView, 'walletsById'>,
  ctx: Pick<PlanContext, 'now'>,
): Planned<null> {
  return planned(
    {
      patch: order.flatMap((id, index) => {
        const wallet = view.walletsById[id];
        if (!wallet || wallet.displayOrder === index) return [];
        return [{ table: 'wallets' as const, id, patch: { display_order: index, updated_at: ctx.now } }];
      }),
    },
    null,
  );
}
