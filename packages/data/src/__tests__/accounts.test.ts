import { describe, expect, it } from 'vitest';

import { emailHasAccount } from '../accounts';
import type { MoniSupabase } from '../supabase';

function serverAnswering(answer: { data: unknown; error: { message: string } | null }) {
  const calls: [string, unknown][] = [];
  const supabase = {
    rpc: async (fn: string, args: unknown) => {
      calls.push([fn, args]);
      return answer;
    },
  } as unknown as MoniSupabase;
  return { supabase, calls };
}

describe('emailHasAccount', () => {
  it('asks the server about the trimmed address and passes its answer on', async () => {
    const { supabase, calls } = serverAnswering({ data: true, error: null });
    await expect(emailHasAccount(supabase, '  kai@example.com ')).resolves.toBe(true);
    expect(calls).toEqual([['email_has_account', { email: 'kai@example.com' }]]);
  });

  it('reads no account as false', async () => {
    const { supabase } = serverAnswering({ data: false, error: null });
    await expect(emailHasAccount(supabase, 'new@example.com')).resolves.toBe(false);
  });

  it("throws the server's refusal in its words", async () => {
    const { supabase } = serverAnswering({
      data: null,
      error: { message: 'Too many email checks. Try again in a few minutes.' },
    });
    await expect(emailHasAccount(supabase, 'kai@example.com')).rejects.toThrow(
      'Too many email checks. Try again in a few minutes.',
    );
  });
});
