import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { ZERO_DECIMAL_CURRENCIES } from '../glossary';

const MONEY_GO = new URL('../../../../apps/backend/internal/chat/money.go', import.meta.url);

/** The keys of Go's `zeroDecimal` map, in source order. */
function goZeroDecimal(): string[] {
  const block = /var zeroDecimal = map\[string\]bool\{([^}]*)\}/.exec(readFileSync(MONEY_GO, 'utf8'))?.[1] ?? '';
  return [...block.matchAll(/"([A-Z]{3})":\s*true/g)].map((m) => m[1]!);
}

describe('zero-decimal currencies', () => {
  it('are yen, won and dong, the same list in the apps and the Go gateway', () => {
    expect(ZERO_DECIMAL_CURRENCIES).toEqual(['JPY', 'KRW', 'VND']);
    expect(goZeroDecimal()).toEqual(['JPY', 'KRW', 'VND']);
  });
});
