import { resolveCurrencyOption } from '@/constants/currencies';

/** Sentence case, as V2H-Profile writes it: "Malaysian ringgit", "US dollar". */
export function currencyName(code: string): string {
  const words = resolveCurrencyOption(code).name.split(' ');
  if (words.length < 2) return words.join(' ');
  const unit = words.pop() as string;
  return [...words, unit.toLowerCase()].join(' ');
}
