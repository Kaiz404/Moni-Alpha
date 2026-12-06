export type RouteIntent = 'extract' | 'analyze' | 'ambiguous';

const ANALYSIS_START =
  /^(how|what|why|when|where|which|who|am i|did i|do i|have i|should i|can i|could i|is my|are my|is there|are there|will|would|show|list|tell me|summari[sz]e|explain|analy[sz]e|review|compare|trend|budget|spending|over budget|under budget|forecast)\b/i;

/** Topics that only make sense as questions, even when the message also names an amount. */
const ANALYSIS_TOPIC =
  /\b(afford|forecast|payday|pay day|subscriptions?|owe|owing|on track|run out|left to spend|overspen(d|t|ding)|over budget)\b|\bover\s*\?+$/i;

/**
 * Splitting a bill is a request for Moni whatever amounts or dates it names. When it is really a new
 * spend ("Dinner 86, split with Ben"), Moni hands the words to Add with `hand_to_add`.
 */
const SPLIT_REQUEST = /\b(split|splitting|divide|go dutch|share (?:it|this|that|these|them|the bill|the cost))\b/i;

/** "Can you…" or "please…" with no amount and no word for recording is asking Moni, not adding a spend. */
const REQUEST = /^(can you|could you|would you|please|pls|help)\b/i;
const CAPTURE_WORD = /\b(add|log|record|track|note)\b/i;

/** A number that is money, not a head count: "my 2 friends" and "3 ways" name no amount. */
const BARE_AMOUNT = /\b\d+(?:\.\d{1,2})?\b(?!\s*(?:friends?|people|persons?|ways?|pax|of us|guys|others|months?|payments?|instal(?:l)?ments?))/i;

/** "Why is Transportation RM78 over?": a question word and a question mark make a question, amount or not. */
const PLAIN_QUESTION = /^(how|what|why|when|where|which|who)\b.*\?$/is;

/** Words that record money moving, which keep "why paid RM78 for grab?" open to both readings. */
const CAPTURE_VERB = /\b(paid|bought|spent at)\b/i;

const CURRENCY = '(?:rm|usd|myr|sgd|eur|gbp)';

const TRANSACTION_SIGNAL = new RegExp(
  String.raw`\$\s*\d|\b${CURRENCY}\s?\d|(?:^|\s)\d+(?:\.\d{1,2})?\s*${CURRENCY}\b|\b(paid|bought|spent at|transfer to|transfer from|deposit|withdraw|top up|top-up)\b`,
  'i',
);

/**
 * Heuristic intent routing — images always extract; no LLM call.
 */
export function classifyTextIntent(text: string, hasImage: boolean): RouteIntent {
  const trimmed = text.trim();
  if (hasImage) return 'extract';
  if (!trimmed) return 'ambiguous';
  const amount = TRANSACTION_SIGNAL.test(trimmed) || BARE_AMOUNT.test(trimmed);
  if (SPLIT_REQUEST.test(trimmed)) return 'analyze';
  if (REQUEST.test(trimmed) && !amount && !CAPTURE_WORD.test(trimmed)) return 'analyze';

  const asks = trimmed.includes('?') || ANALYSIS_START.test(trimmed);
  const topic = ANALYSIS_TOPIC.test(trimmed);
  const hasTransactionSignal = TRANSACTION_SIGNAL.test(trimmed);

  if (PLAIN_QUESTION.test(trimmed) && !CAPTURE_VERB.test(trimmed)) return 'analyze';

  if (asks && (topic || !hasTransactionSignal)) return 'analyze';
  if (hasTransactionSignal) return asks ? 'ambiguous' : 'extract';
  if (topic) return 'analyze';

  return 'extract';
}

export type ForcedIntent = 'extract' | 'analyze';

/**
 * Where a message goes. In a conversation (`isConversing`) words always go to Moni, who reads them
 * against what came before and hands a new spend to Add; only a fresh message is routed by its words.
 */
export function resolveRoute(text: string, hasImage: boolean, forced?: ForcedIntent, conversing = false): RouteIntent {
  if (forced === 'extract') return 'extract';
  if (forced === 'analyze') return 'analyze';
  if (conversing && !hasImage) return 'analyze';
  return classifyTextIntent(text, hasImage);
}
