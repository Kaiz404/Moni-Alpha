import type { ReceiptDetails } from '@repo/types';

/** A receipt as the `items` split method takes it, before anyone is put on an item. */
export type ReceiptItems = { items: { label: string; amountMinor: number }[]; extrasMinor: number };

/**
 * The receipt's lines as split items. `extrasMinor` is the rest of the bill (tax, service charge,
 * rounding, less discounts, and any line the reader missed), so items and extras always add up to
 * `totalMinor`, the amount the transaction records.
 */
export function itemsFromReceipt(details: ReceiptDetails, totalMinor: number): ReceiptItems {
  const items = details.lines.map((line) => ({ label: line.name, amountMinor: line.amountMinor }));
  const itemsMinor = items.reduce((sum, item) => sum + item.amountMinor, 0);
  return { items, extrasMinor: totalMinor - itemsMinor };
}
