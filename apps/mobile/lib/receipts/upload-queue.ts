import { receiptPath } from '@repo/core';
import type { ProposedTransaction } from '@repo/types';

import { imageUploadMMKV } from '@/lib/mmkv/image-uploads';
import { saveImageLocally, uploadReceiptImage } from '@/lib/receipts/images';
import { transactions$ } from '@/lib/store';
import { hasRow } from '@/lib/store/helpers';
import { getUserId } from '@/lib/supabase/client';
import { updateProposalImageUri } from '@/lib/supabase/proposed-transactions';
import { setTransactionReceipt } from '@/lib/supabase/transactions';

const QUEUE_KEY = 'pending_image_uploads';

type PendingUpload = {
  target: 'proposal' | 'transaction';
  id: string;
  localUri: string;
  userId: string;
};

/** Queued by builds from before an upload could target a transaction. */
type LegacyProposalUpload = { proposalId: string; localUri: string; userId: string };

function fromLegacy(item: LegacyProposalUpload): PendingUpload {
  return { target: 'proposal', id: item.proposalId, localUri: item.localUri, userId: item.userId };
}

const uploadKey = (item: PendingUpload) => `${item.localUri}|${item.target}|${item.id}`;

function readQueue(): PendingUpload[] {
  try {
    const raw = imageUploadMMKV.getString(QUEUE_KEY);
    const stored: (PendingUpload | LegacyProposalUpload)[] = raw ? JSON.parse(raw) : [];
    return stored.map((item) => ('proposalId' in item ? fromLegacy(item) : item));
  } catch {
    return [];
  }
}

function writeQueue(items: PendingUpload[]) {
  imageUploadMMKV.set(QUEUE_KEY, JSON.stringify(items));
}

export function enqueueImageUpload(item: PendingUpload) {
  writeQueue([...readQueue(), item]);
}

export function getPendingUploadCount(): number {
  return readQueue().length;
}

/** Moves a capture's receipt photo, uploaded or still queued, onto the transaction Approve wrote. */
export function keepProposalReceipt(
  proposal: Pick<ProposedTransaction, 'id' | 'sourceImageUri' | 'userId'>,
  transactionId: string,
): void {
  const uri = proposal.sourceImageUri;
  if (!uri) return;
  const stored = receiptPath(uri);
  if (stored) {
    setTransactionReceipt(transactionId, stored);
    return;
  }
  const queue = readQueue();
  const queued = queue.some((item) => item.target === 'proposal' && item.id === proposal.id);
  // After an Undo the photo's earlier item points at the deleted transaction, so queue it again.
  writeQueue(
    queued
      ? queue.map((item) =>
          item.target === 'proposal' && item.id === proposal.id
            ? { ...item, target: 'transaction', id: transactionId }
            : item,
        )
      : [...queue, { target: 'transaction', id: transactionId, localUri: uri, userId: proposal.userId }],
  );
  void drainImageUploadQueue().catch(() => {});
}

/** Undo of `keepProposalReceipt`: a photo still queued for the transaction goes back to its capture. */
export function returnProposalReceipt(
  proposal: Pick<ProposedTransaction, 'id' | 'sourceImageUri'>,
  transactionId: string,
): void {
  const uri = proposal.sourceImageUri;
  if (!uri || receiptPath(uri)) return;
  writeQueue(
    readQueue().map((item) =>
      item.target === 'transaction' && item.id === transactionId && item.localUri === uri
        ? { ...item, target: 'proposal', id: proposal.id }
        : item,
    ),
  );
}

export async function keepScannedReceipt(imageUri: string, transactionId: string): Promise<void> {
  const userId = await getUserId();
  if (!userId) return;
  enqueueImageUpload({
    target: 'transaction',
    id: transactionId,
    localUri: await saveImageLocally(imageUri),
    userId,
  });
  await drainImageUploadQueue();
}

/** True once the item needs no more tries: linked, or its transaction was deleted. */
async function link(item: PendingUpload, path: string): Promise<boolean> {
  if (item.target === 'proposal') return updateProposalImageUri(item.id, path);
  if (hasRow(transactions$, item.id)) setTransactionReceipt(item.id, path);
  return true;
}

export async function drainImageUploadQueue(): Promise<number> {
  const queue = readQueue();
  if (queue.length === 0) return 0;

  // RootLayout can run before Supabase restores the MMKV-backed session. Do
  // not make an unauthenticated Storage request: it is guaranteed to fail RLS
  // and the item remains safely queued for the next foreground transition.
  const authenticatedUserID = await getUserId();
  if (!authenticatedUserID) return 0;

  const done = new Set<PendingUpload>();
  for (const item of queue) {
    if (item.userId !== authenticatedUserID) continue;
    try {
      const path = await uploadReceiptImage(item.localUri, item.userId, item.id);
      // An Undo may have sent the photo back to its capture while it uploaded: the next drain links it there.
      if (path && stillQueued(item) && (await link(item, path))) done.add(item);
    } catch {}
  }
  removeUploaded(done);
  return done.size;
}

function stillQueued(item: PendingUpload): boolean {
  return readQueue().some((each) => uploadKey(each) === uploadKey(item));
}

/** Re-reads the queue, so items queued or retargeted during a drain survive it. */
function removeUploaded(done: ReadonlySet<PendingUpload>): void {
  const uploaded = new Set([...done].map(uploadKey));
  writeQueue(readQueue().filter((item) => !uploaded.has(uploadKey(item))));
}
