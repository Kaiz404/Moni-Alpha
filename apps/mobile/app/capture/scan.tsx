import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { CaptureResult } from '@/components/capture/capture-result-card';
import {
  CaptureAdded,
  CaptureFailed,
  CaptureReading,
} from '@/components/capture/scan-stages';
import type { WindowFrame } from '@/components/capture/receipt-flight';
import { useCaptureFlow } from '@/components/capture/use-capture-flow';
import { Page } from '@/components/ui/page';
import { scanAndNormalizeReceipt } from '@/lib/receipts/scan-receipt';

/**
 * Scan a receipt: the ML Kit document scanner is the camera stage (D11), then
 * Moni reads the image and the check page approves it straight to the ledger. The receipt
 * flies from the reading viewfinder into the check page's header (#123).
 */
export default function ScanScreen() {
  const flow = useCaptureFlow('camera');
  const { stage, read, dispatch } = flow;
  const opened = useRef(false);
  const [receiptFrom, setReceiptFrom] = useState<WindowFrame | null>(null);

  useEffect(() => {
    if (stage.name !== 'capture') {
      opened.current = false;
      return;
    }
    if (opened.current) return;
    opened.current = true;
    void scanAndNormalizeReceipt().then((imageUri) => {
      if (imageUri) void read({ source: 'camera', imageUri });
      else router.back();
    });
  }, [read, stage.name]);

  const retake = () => dispatch({ type: 'retry' });

  switch (stage.name) {
    case 'capture':
      return (
        <Page
          screen="capture"
          kind="task"
          title="Scan a receipt"
        >
          {null}
        </Page>
      );
    case 'reading':
      return (
        <CaptureReading
          quote={stage.quote}
          onReceiptFrame={setReceiptFrom}
        />
      );
    case 'result':
      return (
        <CaptureResult
          quote={stage.quote}
          draft={stage.draft}
          here={flow.here}
          onEdit={(patch) => dispatch({ type: 'edit', patch })}
          again={{
            label: 'Retake',
            icon: 'camera-retake-outline',
            onPress: retake,
          }}
          onApprove={() => void flow.approve()}
          approving={flow.approving}
          receiptFrom={receiptFrom}
        />
      );
    case 'approved':
      return flow.added ? (
        <CaptureAdded
          categoryName={flow.categoryName}
          another={{ label: 'Scan another', onPress: retake }}
        />
      ) : null;
    case 'failed':
      return (
        <CaptureFailed
          quote={stage.quote}
          failure={stage.failure}
          title="Scan a receipt"
          onRetry={stage.failure === 'unavailable' ? () => void flow.reread() : retake}
          onKeep={flow.guided ? undefined : flow.keep}
          onTypeIt={flow.typeInstead}
        />
      );
  }
}
