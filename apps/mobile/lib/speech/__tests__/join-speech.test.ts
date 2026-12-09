import { joinSpeech } from '../speech-recognition';

jest.mock('expo-speech-recognition', () => ({ ExpoSpeechRecognitionModule: {} }));
jest.mock('@/lib/store', () => ({ wallets$: { peek: () => ({}) }, categories$: { peek: () => ({}) } }));
jest.mock('@/lib/permissions/ask-for-permission', () => ({ askForPermission: jest.fn() }));

describe('joinSpeech', () => {
  it('adds a new segment after the words already final', () => {
    expect(joinSpeech('Coffee', 'five?')).toBe('Coffee five?');
  });

  it('starts from the first result', () => {
    expect(joinSpeech('', 'Coffee')).toBe('Coffee');
  });

  it('ignores a final segment sent twice', () => {
    expect(joinSpeech('Coffee', 'Coffee')).toBe('Coffee');
    expect(joinSpeech('Coffee', 'coffee.')).toBe('Coffee');
  });

  it('takes a result that repeats the final words as the whole transcript', () => {
    expect(joinSpeech('Coffee', 'Coffee five?')).toBe('Coffee five?');
  });

  it('keeps a word that only ends like the last one', () => {
    expect(joinSpeech('lunch twelve', 'elve')).toBe('lunch twelve elve');
  });
});
