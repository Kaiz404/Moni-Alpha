import { describe, expect, it } from 'vitest';
import { showsGetApp } from '../get-app';

describe('Get the app', () => {
  const android = 'Mozilla/5.0 (Linux; Android 14; Redmi Note 13) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
  const day = 24 * 60 * 60 * 1000;

  it('shows on Android only, and stays closed for 30 days', () => {
    expect(showsGetApp(android, null, 100 * day)).toBe(true);
    expect(showsGetApp(iphone, null, 100 * day)).toBe(false);
    expect(showsGetApp(android, 80 * day, 100 * day)).toBe(false);
    expect(showsGetApp(android, 70 * day, 100 * day)).toBe(true);
  });
});
