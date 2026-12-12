import { useValue } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { processQueue } from '@/lib/ai/queue-processor';
import { releaseHeld } from '@/lib/ai/processing-queue';
import { useUserId } from '@/lib/auth/use-user-id';
import { approveCapture } from '@/lib/capture/approve-capture';
import { phoneMayLocate } from '@/lib/capture/entry-place';
import {
  START,
  captureStage,
  type CaptureQuote,
  type CaptureSource,
} from '@/lib/capture/capture-stage';
import { dropHeldCapture, holdCapture } from '@/lib/capture/held-capture';
import { readCapture } from '@/lib/capture/read-capture';
import { keepScannedReceipt } from '@/lib/receipts/upload-queue';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { categoriesForUser$, transactions$, walletsForUser$ } from '@/lib/finance/selectors';
import { showToast } from '@/lib/toast/toast-store';
import { currentGuide } from '@/lib/onboarding/guide-store';
import { getDefaultWalletId } from '@/lib/wallets/default-wallet';
import {
  prefetchTransactionLocation,
  type EntryLocation,
} from '@/lib/transactions/prefetch-location';
import { deviceCalendar } from '@/lib/dates/device-calendar';

const HISTORY = 500;

/**
 * The stage machine for Say it and Scan a receipt, with the reader and the
 * ledger write wired in. Nothing is written until `approve`. A capture the
 * reader could not reach is held in the queue. Leaving the page sends it to
 * Review once Moni is back.
 */
export function useCaptureFlow(source: CaptureSource) {
  const userId = useUserId();
  const currency = useMainCurrency();
  const [stage, dispatch] = useReducer(captureStage, START);
  const [approving, setApproving] = useState(false);
  const [added, setAdded] = useState(false);
  const [here, setHere] = useState<EntryLocation>({ status: 'none' });
  const wallets = useValue(walletsForUser$(userId));
  const categories = useValue(categoriesForUser$(userId));
  const history = useValue(transactions$({ userId, limit: HISTORY }));

  const heldId = useRef<string | null>(null);
  const left = useRef(false);
  // Onboarding's first entry goes straight back to Home, where it lands (OB5-10).
  const [guided] = useState(() => {
    const guide = currentGuide();
    return guide.kind === 'step' && guide.step === 'first_entry';
  });

  const keepHeld = useCallback(() => {
    const id = heldId.current;
    if (!id) return;
    heldId.current = null;
    releaseHeld(id);
    void processQueue();
  }, []);

  useEffect(() => {
    void prefetchTransactionLocation(setHere);
  }, []);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      keepHeld();
    };
  }, [keepHeld]);

  const dropHeld = () => {
    if (heldId.current) dropHeldCapture(heldId.current);
    heldId.current = null;
  };

  const readQuote = async (quote: CaptureQuote) => {
    const result =
      quote.source === 'voice' && !quote.text.trim()
        ? ({ status: 'unreadable', reason: 'Nothing was heard' } as const)
        : await readCapture(quote, {
            // The reader still sees only main-currency wallets (all of them when none is in it);
            // offering it foreign wallets changes its answers and waits on an eval run.
            wallets: wallets.some((wallet) => wallet.currency === currency)
              ? wallets.filter((wallet) => wallet.currency === currency)
              : wallets,
            categories,
            history,
            defaultWalletId: getDefaultWalletId(),
          });
    if (result.status === 'unavailable') {
      heldId.current ??= await holdCapture(quote).catch(() => null);
      if (left.current) keepHeld();
    } else {
      dropHeld();
    }
    dispatch({ type: 'read', result });
  };

  const read = async (quote: CaptureQuote) => {
    dispatch({ type: 'captured', quote });
    await readQuote(quote);
  };

  /** The same words or the same photo, read again. */
  const reread = async () => {
    if (stage.name !== 'failed') return;
    dispatch({ type: 'reread' });
    await readQuote(stage.quote);
  };

  /** A new capture in place of this one: what Moni couldn't read is let go, not kept. */
  const captureAgain = () => {
    dropHeld();
    dispatch({ type: 'retry' });
  };

  const keep = () => {
    keepHeld();
    showToast({ text: 'Kept for Review' });
    router.back();
  };

  const typeInstead = () => {
    dropHeld();
    router.replace('/transaction/new');
  };

  const approve = async () => {
    if (stage.name !== 'result' || !stage.draft.walletId) return;
    setApproving(true);
    try {
      const draft = { ...stage.draft, walletId: stage.draft.walletId };
      const wallet = wallets.find((item) => item.id === draft.walletId);
      const transaction = await approveCapture(
        draft,
        source,
        {
          place: draft.place,
          here,
          phoneAllowed: phoneMayLocate(
            wallet,
            deviceCalendar.dayKey(draft.transactionDate),
          ),
        },
      );
      if (transaction && stage.quote.source === 'camera')
        void keepScannedReceipt(stage.quote.imageUri, transaction.id).catch(() => {});
      if (guided) {
        router.dismissTo('/');
        return;
      }
      setAdded(true);
      dispatch({ type: 'approved' });
    } catch (error) {
      Alert.alert(
        'Could not add this',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setApproving(false);
    }
  };

  const categoryName =
    stage.name === 'approved'
      ? (categories.find((item) => item.id === stage.draft.categoryId)
          ?.name ?? null)
      : null;

  return {
    stage,
    dispatch,
    read,
    reread,
    captureAgain,
    keep,
    typeInstead,
    approve,
    approving,
    added,
    categoryName,
    here,
    guided,
  };
}
