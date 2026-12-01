import { describe, expect, it } from 'vitest';

import { needsBirthMonth } from '../sign-up-age';

describe('needsBirthMonth', () => {
  it('holds a Google sign-up back until it gives a birth month', () => {
    expect(needsBirthMonth({ app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Kai' } })).toBe(true);
    expect(needsBirthMonth({ app_metadata: { provider: 'google' }, user_metadata: { birth_month: '2001' } })).toBe(true);
    expect(needsBirthMonth({ app_metadata: { provider: 'google' }, user_metadata: null })).toBe(true);
  });

  it('lets a Google sign-up in once it has one', () => {
    expect(needsBirthMonth({ app_metadata: { provider: 'google' }, user_metadata: { birth_month: '2001-04' } })).toBe(false);
  });

  it('never holds back an email sign-up, whose form already asked, or no user', () => {
    expect(needsBirthMonth({ app_metadata: { provider: 'email' }, user_metadata: { display_name: 'Kai' } })).toBe(false);
    expect(needsBirthMonth({})).toBe(false);
    expect(needsBirthMonth(null)).toBe(false);
  });
});
