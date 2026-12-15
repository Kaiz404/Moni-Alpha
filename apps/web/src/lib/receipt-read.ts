'use client';

import { extractDateContext, itemsLabel, planReceiptDetails, receiptFromResult } from '@repo/core';
import type { ReceiptDetails } from '@repo/types';
import { useSyncExternalStore } from 'react';
import { webAiClient } from '@/lib/ai';
import { commit, ledgerViewNow } from '@/lib/ledger/commit';
import type { Ledger } from '@/lib/ledger/use-ledger';

/** The phone's `VISION_MAX_EDGE_PX`: the reader never sees a bigger photo. */
const MAX_EDGE = 1024;

/** Where reading one transaction's receipt is: reading, or failed with the photo kept for Try again. */
type ReceiptRead = { status: 'reading' | 'failed'; file: File };

let reads: Record<string, ReceiptRead | undefined> = {};
const listeners = new Set<() => void>();

function set(id: string, read: ReceiptRead | undefined) {
  reads = { ...reads, [id]: read };
  listeners.forEach((listener) => listener());
}

/** How a transaction's receipt read is going, the same in the detail pane and the split view. */
export function useReceiptRead(id: string): ReceiptRead | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => reads[id],
    () => undefined,
  );
}

/** The photo as a JPEG data URL no wider or taller than the phone sends. */
async function jpegOf(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

/**
 * Reads a receipt photo for a transaction already in the ledger and keeps only its lines (#215): the amount,
 * shop, date and category stay as they were.
 */
export async function readReceipt(id: string, file: File, ledger: Ledger): Promise<ReceiptDetails | null> {
  set(id, { status: 'reading', file });
  let details: ReceiptDetails | null = null;
  try {
    const result = await webAiClient().extractFromImage({
      imageUri: await jpegOf(file),
      wallets: ledger.wallets.map((wallet) => ({ id: wallet.id, name: wallet.name, type: wallet.type, currency: wallet.currency })),
      ...extractDateContext(new Date()),
    });
    details = receiptFromResult(result);
  } catch {
    details = null;
  }
  if (!details) {
    set(id, { status: 'failed', file });
    return null;
  }
  set(id, undefined);
  return commit(planReceiptDetails(id, details, ledgerViewNow(), { now: new Date().toISOString() }), `${itemsLabel(details.lines.length)} read`) ? details : null;
}

export function forgetReceiptRead(id: string) {
  set(id, undefined);
}
