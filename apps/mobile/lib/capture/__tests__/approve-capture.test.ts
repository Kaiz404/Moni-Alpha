import type { MinorAmount } from '@repo/types';

import { approveCapture } from '@/lib/capture/approve-capture';
import type { CaptureDraft } from '@/lib/capture/capture-stage';
import { createTransaction } from '@/lib/supabase/transactions';

jest.mock('@/lib/store', () => ({ isMigrated: () => false }));
jest.mock('@/lib/supabase/transactions', () => ({
  createTransaction: jest.fn(async () => ({ id: 'saved' })),
}));

const receipt = {
  totalMinor: 1309 as MinorAmount,
  lines: [
    { name: 'Laksa', quantity: null, amountMinor: 750 as MinorAmount },
    { name: 'Teh Peng', quantity: 2, amountMinor: 440 as MinorAmount },
  ],
  subtotalMinor: 1190 as MinorAmount,
  taxMinor: null,
  serviceChargeMinor: 119 as MinorAmount,
  discountMinor: null,
  linesMatchTotal: true,
};

const draft: CaptureDraft & { walletId: string } = {
  kind: 'expense',
  merchant: 'Kopitiam: laksa, teh peng',
  amountMinor: 1309 as MinorAmount,
  categoryId: 'food',
  walletId: 'cash',
  transactionDate: '2026-10-14T06:04:00.000Z',
  evidence: 'Moni read 2 items and a total of RM13.09.',
  itemCount: 2,
  receipt,
  place: { kind: 'auto' },
};

const place = { place: { kind: 'auto' } as const, here: { status: 'none' } as const, phoneAllowed: true };

describe('approving a scanned receipt', () => {
  beforeEach(() => jest.mocked(createTransaction).mockClear());

  it('saves its lines on the transaction', async () => {
    await approveCapture(draft, 'camera', place);
    expect(jest.mocked(createTransaction).mock.calls[0]?.[0].metadata).toEqual({ receipt });
  });

  it('saves no receipt for a capture without lines', async () => {
    await approveCapture({ ...draft, receipt: null }, 'voice', place);
    expect(jest.mocked(createTransaction).mock.calls[0]?.[0].metadata).toBeUndefined();
  });
});
