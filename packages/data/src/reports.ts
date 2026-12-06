import { newReportSchema, type NewReport } from '@repo/types';

import { signedInUserId } from './profile';
import { isNetworkError, type MoniSupabase } from './supabase';

/** `offline`: it never reached the server, so the sheet keeps the words for another try. */
export type SendReportResult = { kind: 'sent' } | { kind: 'offline' } | { kind: 'failed'; message: string };

/** Adds one row to `reports`. Insert only: the row can't be read back, so nothing is selected. */
export async function sendReport(supabase: MoniSupabase, input: NewReport): Promise<SendReportResult> {
  const report = newReportSchema.parse(input);
  const userId = await signedInUserId(supabase);
  if (!userId) return { kind: 'failed', message: 'Sign in again, then try once more.' };
  const { error } = await supabase.from('reports').insert(
    report.kind === 'problem'
      ? { user_id: userId, kind: report.kind, message: report.message, context: report.context }
      : {
          user_id: userId,
          kind: report.kind,
          reason: report.reason,
          answer: report.answer,
          question: report.question,
          chat_message_id: report.chatMessageId,
          context: report.context,
        },
  );
  if (!error) return { kind: 'sent' };
  return isNetworkError(error.message) ? { kind: 'offline' } : { kind: 'failed', message: error.message };
}
