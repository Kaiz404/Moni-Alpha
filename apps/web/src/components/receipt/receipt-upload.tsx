'use client';

import type { FinanceTransaction } from '@repo/core';
import type { ReceiptDetails } from '@repo/types';
import { useRef } from 'react';
import { ConsentDialog } from '@/components/chat/consent-dialog';
import { Glyph } from '@/components/ledger/glyph';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { answerReceiptConsent, forgetReceiptRead, readReceipt, useReceiptRead } from '@/lib/receipt-read';
import './receipt.css';

/**
 * Upload the receipt (#215): a photo from the files, or the camera on a phone browser, read the moment it is
 * picked. Only its lines are kept. `row` is the detail pane's Receipt row; `big` fills a split's Items view.
 */
export function ReceiptUpload({
  ledger,
  transaction,
  look,
  onRead,
  onEvenly,
}: {
  ledger: Ledger;
  transaction: FinanceTransaction;
  look: 'row' | 'big';
  onRead?: (details: ReceiptDetails) => void;
  /** The split's way out of a receipt Moni couldn't read. */
  onEvenly?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const state = useReceiptRead(transaction.id);
  const done = (details: ReceiptDetails | null) => details && onRead?.(details);
  const pick = (file: File | undefined) => file && void readReceipt(transaction.id, file, ledger).then(done);
  const retry = () => state && void readReceipt(transaction.id, state.file, ledger).then(done);

  const picker = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      hidden
      onChange={(event) => {
        pick(event.target.files?.[0]);
        event.target.value = '';
      }}
    />
  );
  const consent = state?.status === 'asking' && (
    <ConsentDialog
      use="receipts"
      onTurnOn={() => void answerReceiptConsent(transaction.id, true, ledger).then(done)}
      onNotNow={() => void answerReceiptConsent(transaction.id, false, ledger)}
    />
  );

  if (state?.status === 'reading')
    return (
      <div className={`receipt-read receipt-read-${look} rise`} role="status">
        <span className="receipt-thumb receipt-reading" aria-hidden="true">
          <Glyph name="receipt-text-outline" size={20} />
        </span>
        <span className="receipt-row-text">
          <b>Reading</b>
        </span>
      </div>
    );
  if (state?.status === 'failed')
    return (
      <div className={`receipt-read receipt-read-${look} rise`} role="alert">
        <span className="receipt-row-text">
          <b>Moni couldn&apos;t read this receipt</b>
        </span>
        <span className="receipt-read-actions">
          {onEvenly && (
            <button type="button" className="btn btn-sand press" onClick={() => (forgetReceiptRead(transaction.id), onEvenly())}>
              Evenly
            </button>
          )}
          <button type="button" className="btn btn-ink press" onClick={retry}>
            Try again
          </button>
        </span>
      </div>
    );
  return (
    <>
      {picker}
      {consent}
      {look === 'big' ? (
        <button type="button" className="btn btn-ink btn-lg press receipt-upload-big" onClick={() => input.current?.click()}>
          <Glyph name="camera-outline" size={20} />
          Upload the receipt
        </button>
      ) : (
        <button type="button" className="receipt-row press" onClick={() => input.current?.click()}>
          <span className="receipt-thumb">
            <Glyph name="receipt-text-outline" size={20} />
          </span>
          <span className="receipt-row-text">
            <b>Upload the receipt</b>
          </span>
          <Glyph name="chevron-right" size={20} />
        </button>
      )}
    </>
  );
}
