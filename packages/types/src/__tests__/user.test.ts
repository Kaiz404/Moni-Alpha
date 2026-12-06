import { describe, expect, it } from 'vitest';
import { userPreferencesSchema } from '../user';

describe('userPreferencesSchema set-up fields', () => {
  it('keeps a finished set-up and a hidden checklist', () => {
    expect(
      userPreferencesSchema.parse({ currency: 'SGD', setup_finished_at: '2026-10-14T07:00:00.000Z', setup_checklist_hidden: true }),
    ).toEqual({
      currency: 'SGD',
      theme: 'system',
      notifications_enabled: true,
      setup_finished_at: '2026-10-14T07:00:00.000Z',
      setup_checklist_hidden: true,
    });
  });

  it('drops a malformed set-up time instead of failing the whole profile', () => {
    expect(userPreferencesSchema.parse({ currency: 'SGD', setup_finished_at: 'yesterday' })).toEqual({
      currency: 'SGD',
      theme: 'system',
      notifications_enabled: true,
    });
  });
});

describe('userPreferencesSchema sounds_on', () => {
  it.each([
    [{ sounds_on: false }, false],
    [{ sounds_on: true }, true],
    [{}, undefined],
    [{ sounds_on: 'loud' }, undefined],
  ])('%j reads sounds_on as %s', (stored, expected) => {
    expect(userPreferencesSchema.parse(stored).sounds_on).toBe(expected);
  });
});
