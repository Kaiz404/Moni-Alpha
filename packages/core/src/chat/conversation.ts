/**
 * One of Moni's turns in a chat thread, as routing reads it. Each app maps its own messages to this.
 * - `answer`: the agent's reply to a question, with or without a card.
 * - `question`: Moni asked the user something (a split question with choices).
 * - `open_draft`: a split or category draft not yet recorded, applied or replaced.
 * - `capture`: a new record's draft, or the pointer to Add.
 * - `other`: anything else (errors, cards without a reply, settled drafts, budget steps).
 */
export type MoniTurn = {
  at: string;
  kind: 'answer' | 'question' | 'open_draft' | 'capture' | 'other';
};

/** How long after Moni's last turn a message still reads as part of the conversation. */
export const CONVERSING_MS = 30 * 60 * 1000;

/**
 * True while the user is talking with Moni: the latest of Moni's turns is an answer, a question or an
 * open draft from the last 30 minutes. Then a message follows up on it, whatever words it uses, and
 * goes to Moni, who hands a new spend to Add itself.
 */
export function isConversing(moniTurns: readonly MoniTurn[], now: Date): boolean {
  const last = moniTurns.at(-1);
  if (!last || last.kind === 'capture' || last.kind === 'other') return false;
  const age = now.getTime() - Date.parse(last.at);
  return age >= 0 && age <= CONVERSING_MS;
}
