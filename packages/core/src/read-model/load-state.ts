/**
 * What a card or screen draws: its blocks while the first pull is out, its error where a table it reads
 * failed, its empty state only once the pull landed with nothing, and its content otherwise (W2-States, M4).
 */
export type LoadState = 'loading' | 'failed' | 'empty' | 'ready';

/** Where a table's first pull of this session stands: refused is an answer, no answer is retrying. */
export type FirstPull = 'landed' | 'out' | 'unanswered' | 'refused';

export type TableRead = { pull: FirstPull; rows: number };

/**
 * What a screen drawn from these tables shows. Only a table holding no rows decides: refused, the screen
 * says so rather than draw a false zero (M4); out, the screen waits. With no answer it stops waiting once
 * the first table, the one the screen is drawn from, holds rows, so a phone offline with wallets and no
 * spending still opens. The other way round, spending without its wallets would draw RM0.00 (#259).
 */
export function loadStateOf(reads: readonly TableRead[]): LoadState {
  const empty = reads.filter((read) => read.rows === 0);
  if (empty.some((read) => read.pull === 'refused')) return 'failed';
  const drawable = (reads[0]?.rows ?? 0) > 0;
  if (empty.some((read) => read.pull === 'out' || (read.pull === 'unanswered' && !drawable))) return 'loading';
  return empty.length === reads.length ? 'empty' : 'ready';
}
