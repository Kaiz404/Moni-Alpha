import { formatMoney } from '@repo/core';

/** Sample amounts in the currencies with no decimals; the rest use 12.50, 450 and 5. */
const SAMPLE_MAJOR: Record<string, { lunch: number; food: number; coffee: number }> = {
  JPY: { lunch: 1200, food: 45000, coffee: 500 },
  KRW: { lunch: 12000, food: 450000, coffee: 5000 },
  VND: { lunch: 120000, food: 4500000, coffee: 50000 },
};

function sampleMajor(currency: string) {
  return SAMPLE_MAJOR[currency.toUpperCase()] ?? { lunch: 12.5, food: 450, coffee: 5 };
}

/** A sample spend in the main currency: "RM12.50 at Noodle Bar", or "¥1,200 at Noodle Bar" in yen. */
export function sampleSpend(currency: string): string {
  return `${formatMoney(Math.round(sampleMajor(currency).lunch * 100), currency)} at Noodle Bar`;
}

/** A month's sample food budget in the main currency: "RM450", or "¥45,000" in yen. */
export function sampleFoodBudget(currency: string): string {
  return formatMoney(sampleMajor(currency).food * 100, currency, { whole: true });
}

/** Say it's spoken example, a price in the main currency with no mark: "Coffee, 5", or "Coffee, 500" in yen. */
export function sampleSpoken(currency: string): string {
  return `Coffee, ${sampleMajor(currency).coffee.toLocaleString('en-US')}`;
}
