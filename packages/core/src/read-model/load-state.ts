/**
 * What a card or screen draws: its blocks while the first pull is out, its error where a table it reads
 * failed, its empty state only once the pull landed with nothing, and its content otherwise (W2-States, M4).
 */
export type LoadState = 'loading' | 'failed' | 'empty' | 'ready';

/**
 * Where a table's first pull of this session stands: refused is an answer; with no answer it is retrying,
 * `unanswered` over what an earlier pull left on the device and `lost` on a device no pull has reached yet.
 */
export type FirstPull = 'landed' | 'out' | 'unanswered' | 'lost' | 'refused';

export type TableRead = { pull: FirstPull; rows: number };

/**
 * What a screen drawn from these tables shows. Only a table holding no rows decides: refused, the screen
 * says so rather than draw a false zero (M4); out, the screen waits. With no answer it stops waiting once
 * the first table, the one the screen is drawn from, holds rows, so a phone offline with wallets and no
 * spending still opens. The other way round, spending without its wallets would draw RM0.00 (#259). A lost
 * pull always waits: on a first sign-in it means the rows haven't come yet, and wallets drawn without their
 * transactions would each show only their opening balance.
 */
export function loadStateOf(reads: readonly TableRead[]): LoadState {
  const empty = reads.filter((read) => read.rows === 0);
  if (empty.some((read) => read.pull === 'refused')) return 'failed';
  const drawable = (reads[0]?.rows ?? 0) > 0;
  if (empty.some((read) => read.pull === 'out' || read.pull === 'lost' || (read.pull === 'unanswered' && !drawable))) return 'loading';
  return empty.length === reads.length ? 'empty' : 'ready';
}
