'use client';

import { formatMoney } from '@repo/core';
import { Icon } from '@/components/icon';
import { Bubble } from '@/components/ledger/glyph';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { billRefs, detachBill } from './ask';

/** B1 and C2: the bills going with the next message, each with its amount, a receipt mark and ×. */
export function BillChips({ ids, ledger }: { ids: readonly string[]; ledger: Ledger }) {
  const bills = billRefs(ledger, ids);
  if (!bills.length) return null;
  return (
    <ul className="chat-bills" aria-label="Bills going with your message">
      {bills.map((bill) => {
        const category = bill.categoryId ? ledger.projection.categoriesById[bill.categoryId] : undefined;
        return (
          <li key={bill.id} className="chat-bill motion-rise" data-testid="bill-chip">
            <Bubble icon={category?.icon} color={category?.color} size={28} />
            <span className="chat-bill-name">{bill.name}</span>
            <span className="chat-bill-amount num">{formatMoney(bill.amountMinor, bill.currency)}</span>
            {bill.receipt && (
              <span className="chat-bill-receipt" role="img" aria-label="Has a receipt" title="Has a receipt">
                <Icon name="receipt-text" size={16} />
              </span>
            )}
            <button type="button" className="chat-bill-remove press" aria-label={`Remove ${bill.name}`} onClick={() => detachBill(bill.id)}>
              <Icon name="close" size={16} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
