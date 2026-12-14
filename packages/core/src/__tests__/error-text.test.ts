import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { scrubErrorText } from '../error-text';

describe('error text', () => {
  it('scrubs only the first 2000 characters, quickly, however the text is built', () => {
    const started = Date.now();
    const scrubbed = scrubErrorText('=('.repeat(50_000));
    expect(Date.now() - started).toBeLessThan(500);
    expect(scrubbed.length).toBeLessThanOrEqual(2000);
  });

  it('turns every amount into [n], in any format and currency', () => {
    expect(
      [
        'RM12.50',
        '12,50',
        '1.234,56',
        '12.50MYR',
        'Rp 50.000',
        '₱1,250',
        '฿120',
        '₹ 499',
        'JPY 1200',
        'US$ 9.99',
        'RM -3',
      ].map((amount) => scrubErrorText(`paid ${amount} today`)),
    ).toEqual(Array(11).fill('paid [n] today'));
    expect(scrubErrorText('spent 45')).toBe('spent [n]');
    expect(scrubErrorText('spent 45.')).toBe('spent [n].');
  });

  it('keeps the words around a number, codes inside a word and apostrophes', () => {
    expect(scrubErrorText("Can't read SQLSTATE 23505 after 3 tries")).toBe("Can't read SQLSTATE [n] after [n] tries");
  });

  it('turns quoted strings into [text], whichever quotes they use', () => {
    expect(
      scrubErrorText(`wallet 'Maybank Savings' or "Grab Pay", “Kedai ABC” and ‘Tesco’; 'Ali's Mart' too`),
    ).toBe('wallet [text] or [text], [text] and [text]; [text] too');
  });

  it("keeps a Postgres duplicate key's columns and drops its values", () => {
    expect(
      scrubErrorText(
        'duplicate key value violates unique constraint "wallets_user_id_name_key"\n' +
          'Key (user_id, name)=(4f1c2d3e-0000-4000-8000-000000000001, Maybank Savings (joint)) already exists.',
      ),
    ).toBe('duplicate key value violates unique constraint [text]\nKey (user_id, name)=([values]) already exists.');
  });

  it('drops the value a zod enum error quotes', () => {
    const result = z.enum(['expense', 'income']).safeParse('Maybank Savings');
    expect(result.success).toBe(false);
    const message = result.error!.message;
    expect(message).toContain('Maybank Savings');
    expect(scrubErrorText(message)).not.toMatch(/Maybank|expense|income|\d/);
    expect(scrubErrorText("Invalid enum value. Expected 'expense' | 'income', received 'Maybank Savings'")).toBe(
      'Invalid enum value. Expected [text] | [text], received [text]',
    );
  });

  it('is stable when run twice', () => {
    const once = scrubErrorText('Key (a)=(RM 5) and \'x\' at 12.50');
    expect(scrubErrorText(once)).toBe(once);
    expect(once).toBe('Key (a)=([values]) and [text] at [n]');
  });
});
