import { retryDelay } from '../retry-delay';

describe('retryDelay', () => {
  it.each([
    [1, 0, 15_000],
    [2, 0, 30_000],
    [3, 0, 60_000],
    [4, 0, 120_000],
    [5, 0, 240_000],
    [6, 0, 300_000],
    [20, 0.99, 300_000],
  ])('after %i failures with jitter %f waits %i ms', (failures, random, expected) => {
    expect(retryDelay(failures, random)).toBe(expected);
  });

  it('adds at most a fifth for jitter', () => {
    expect(retryDelay(1, 0.5)).toBe(16_500);
    expect(retryDelay(2, 0.999)).toBe(35_994);
  });
});
