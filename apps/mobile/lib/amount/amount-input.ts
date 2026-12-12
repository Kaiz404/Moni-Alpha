import { currencyDecimals, fitTypedAmount, parseTypedAmount, typedDecimal } from '@repo/core';
import { minorToNumber, type MinorAmount } from '@repo/types';

export type AmountKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '.'
  | 'back';

/** The keypad in reading order, as V2A-CaptureType and V2P-AmountPage draw it. */
export const AMOUNT_KEYS = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '.',
  '0',
  'back',
] as const satisfies readonly AmountKey[];

const MAX_WHOLE_DIGITS = 9;

/**
 * Applies one key to what the user has typed so far: digits with at most one
 * point, nine digits before it and the currency's decimals after. A key that
 * would break a limit leaves the text unchanged.
 */
export function pressAmountKey(typed: string, key: AmountKey, currency: string): string {
  const decimalsAllowed = currencyDecimals(currency);
  typed = fitTypedAmount(typed, currency);
  if (key === 'back') return typed.slice(0, -1);
  const [whole, decimals] = typed.split('.');
  if (key === '.') {
    if (decimals !== undefined || decimalsAllowed === 0) return typed;
    return typed === '' ? '0.' : `${typed}.`;
  }
  if (decimals !== undefined) {
    return decimals.length < decimalsAllowed ? typed + key : typed;
  }
  if (whole === '0') return key;
  return whole.length < MAX_WHOLE_DIGITS ? typed + key : typed;
}

/** The line under an amount; `over` reads in Over text. */
export type AmountSentence = { text: string; tone: 'plain' | 'over' };

export type AmountReading = {
  /** Thousands commas, and the typed decimals as typed: `1,250.5`. Empty input reads `0`. */
  display: string;
  value: number;
  minor: MinorAmount;
};

/** A trailing point counts as nothing after it: `20.` is 20. Yen reads no decimals: `20.5` is 20. */
export function readAmount(typed: string, currency: string): AmountReading {
  typed = fitTypedAmount(typed, currency);
  const [whole, decimals] = typed.split('.');
  const grouped = Number(whole || '0').toLocaleString('en-US');
  const minor = parseTypedAmount(typed, currency, { allowZero: true }) ?? (0 as MinorAmount);
  return {
    display: decimals === undefined || currencyDecimals(currency) === 0 ? grouped : `${grouped}.${decimals}`,
    value: minorToNumber(minor),
    minor,
  };
}

/**
 * A typed amount with its thousands grouped as `formatMoney` shows them: "2281.80" reads
 * "2,281.80", and yen keeps no decimals: "1234.5" reads "1,234.". A comma the user types reads as
 * `typedDecimal` reads it, so "99,5" is "99.5"; the commas already on screen only group, and
 * backspace on one takes the digit before it, since the comma alone would come straight back.
 */
export function groupTypedAmount(next: string, previous: string, currency: string): string {
  const bare = (text: string) => fitTypedAmount(text.replace(/[^0-9.]/g, ''), currency);
  let typed: string;
  if (next.length < previous.length) {
    typed = bare(next);
    if (typed === bare(previous)) {
      const at = [...next].findIndex((char, index) => char !== previous[index]);
      const cut = at === -1 ? next.length : at;
      typed = bare(next.slice(0, cut - 1) + next.slice(cut));
    }
  } else {
    typed = bare(typedDecimal(next, { partial: true }));
  }
  const [whole, ...rest] = typed.split('.');
  const grouped = whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return rest.length > 0 ? `${grouped}.${rest.join('')}` : grouped;
}
