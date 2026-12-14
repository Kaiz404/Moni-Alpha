import {
  readCaptureHealth,
  recordMissedTransaction,
  sourceHealth,
} from '../capture-health';

const mockReported: string[] = [];
jest.mock('@/lib/observability/sentry', () => ({
  reportMissedTransaction: (packageName: string) => mockReported.push(packageName),
}));
jest.mock('react-native-mmkv', () => {
  const values = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (key: string) => values.get(key),
      set: (key: string, value: string) => void values.set(key, value),
    }),
  };
});

describe('a reported missed transaction', () => {
  it('is kept on the phone and sends the bank app package, and nothing else, to Sentry', () => {
    recordMissedTransaction('com.maybank2u.life', '2026-11-01T02:00:00.000Z');

    expect(sourceHealth(readCaptureHealth(), 'com.maybank2u.life').missed).toEqual([
      '2026-11-01T02:00:00.000Z',
    ]);
    expect(mockReported).toEqual(['com.maybank2u.life']);
  });
});
