import { renderHook } from '@testing-library/react-native';

import { readReceiptFor, useReceiptReading } from '@/lib/receipts/read-receipt';

let mockOnline = false;
const mockExtract = jest.fn();
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: mockOnline, isInternetReachable: mockOnline }),
}));
jest.mock('@/lib/ai/client', () => ({ getAiClient: () => ({ extractFromImage: mockExtract }) }));
jest.mock('@/lib/store/writes', () => ({ commit: jest.fn(), ledgerView: jest.fn() }));
jest.mock('@/lib/receipts/scan-receipt', () => ({ scanAndNormalizeReceipt: jest.fn() }));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

beforeEach(() => {
  mockOnline = false;
  mockExtract.mockResolvedValue({ status: 'unavailable', reason: 'Network request failed' });
});

describe('Reading a receipt for a bill', () => {
  it('says the phone is offline, not that Moni could not read it', async () => {
    await expect(readReceiptFor('t-offline', 'file:///receipt.jpg')).resolves.toBe('offline');
    expect(await (await renderHook(() => useReceiptReading('t-offline'))).result.current).toBe(
      'offline',
    );
  });

  it('stays quiet when Moni is down but the phone is online', async () => {
    mockOnline = true;
    await expect(readReceiptFor('t-online', 'file:///receipt.jpg')).resolves.toBe('unavailable');
    expect(await (await renderHook(() => useReceiptReading('t-online'))).result.current).toBeNull();
  });
});
