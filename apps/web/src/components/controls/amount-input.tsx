'use client';

import { amountPlaceholder, currencyDecimals, fitTypedAmount } from '@repo/core';
import type { ComponentPropsWithRef } from 'react';

/** An amount typed in `currency`: yen takes no point, and the keyboard and placeholder ("0", "0.00") follow. */
export function AmountInput({
  currency,
  onValue,
  placeholder,
  ...input
}: Omit<ComponentPropsWithRef<'input'>, 'onChange' | 'inputMode'> & { currency: string; onValue: (text: string) => void }) {
  return (
    <input
      {...input}
      inputMode={currencyDecimals(currency) === 0 ? 'numeric' : 'decimal'}
      placeholder={placeholder ?? amountPlaceholder(currency)}
      onChange={(event) => onValue(fitTypedAmount(event.target.value, currency))}
    />
  );
}
