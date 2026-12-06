import { extractDateContext, planReceiptDetails, receiptFromResult } from '@repo/core';

import { getAiClient } from '@/lib/ai/client';
import { isOffline } from '@/lib/network/offline';
import { keepScannedReceipt } from '@/lib/receipts/upload-queue';
import { commit, ledgerView, planContext } from '@/lib/store/writes';

export type BillReceiptRead = { ok: true; items: number } | { ok: false; reason: string };

/**
 * A photo sent with one bill attached is that bill's receipt (#215): its lines go on the bill and
 * the photo is kept on it. Never a new capture, and the bill's amount, shop and date stay.
 */
export async function readBillReceipt(billId: string, imageUri: string): Promise<BillReceiptRead> {
  const result = await getAiClient('chat').extractFromImage({
    imageUri,
    wallets: [],
    ...extractDateContext(new Date()),
  });
  if (result.status === 'unavailable') return { ok: false, reason: (await isOffline()) ? 'offline' : result.reason };
  const details = receiptFromResult(result);
  if (!details) return { ok: false, reason: 'receipt' };
  commit(planReceiptDetails(billId, details, ledgerView(), await planContext()));
  void keepScannedReceipt(imageUri, billId).catch((error) => console.warn('[chat] receipt photo kept for later', error));
  return { ok: true, items: details.lines.length };
}
