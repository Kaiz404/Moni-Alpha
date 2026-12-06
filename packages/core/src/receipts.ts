import { receiptDetailsSchema, type ReceiptDetails } from '@repo/types';

/** A public URL the phone stored for an upload before the bucket went private (#72). */
const PUBLIC_URL = /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/receipts\/(.+)$/;
const DEVICE_FILE = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Where a stored receipt photo sits in the `receipts` bucket, from a capture's `source_image_uri` or a
 * transaction's `receipt_image_url`: a path as stored, or the path inside a public URL stored before
 * the bucket went private. Null when nothing is uploaded yet: no photo, or a file still on the phone.
 */
export function receiptPath(stored: string | null | undefined): string | null {
  const value = stored?.trim();
  if (!value) return null;
  const legacy = PUBLIC_URL.exec(value);
  if (legacy) return legacy[1]!;
  return DEVICE_FILE.test(value) ? null : value;
}

/** The scanned receipt's lines stored on a transaction (#208); null when it has none or they don't parse. */
export function receiptDetails(transaction: { metadata: Record<string, unknown> | null | undefined }): ReceiptDetails | null {
  const parsed = receiptDetailsSchema.safeParse(transaction.metadata?.receipt);
  return parsed.success ? parsed.data : null;
}

/**
 * The receipt's total and the amount paid, when they differ: the paid amount stays the truth and the
 * split's extras absorb the gap, so the page only says "The receipt says RM186.40". Null when they agree.
 */
export function receiptMismatch(transaction: {
  amountMinor: number;
  metadata: Record<string, unknown> | null | undefined;
}): { receiptTotalMinor: number; paidMinor: number } | null {
  const details = receiptDetails(transaction);
  if (!details || details.totalMinor === transaction.amountMinor) return null;
  return { receiptTotalMinor: details.totalMinor, paidMinor: transaction.amountMinor };
}
