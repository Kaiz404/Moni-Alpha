import fs from 'node:fs';
import path from 'node:path';
import { createCalendar } from '@repo/core/calendar';
import { buildChatSnapshot, type ToolContext } from '@repo/core/chat';
import type { FinanceAssistantToolSnapshot } from '@repo/types';
import { suiteDir } from '../suites.ts';
import type { LedgerFixture } from './ledger-kit.ts';

export function ledgerFile(id: string): string {
  return path.join(suiteDir('chat-agent'), 'ledgers', `${id}.json`);
}

export function readLedger(id: string): LedgerFixture {
  return JSON.parse(fs.readFileSync(ledgerFile(id), 'utf8')) as LedgerFixture;
}

/** What the app hands the tools on this user's phone. */
export function toolContext(ledger: LedgerFixture): ToolContext {
  return {
    projection: ledger.projection,
    userId: ledger.userId,
    now: new Date(ledger.now),
    calendar: createCalendar(ledger.timeZone),
    mainCurrency: ledger.mainCurrency,
    monthlyBudget: ledger.monthlyBudget,
  };
}

/** The snapshot both apps send with a question today. */
export function snapshotFor(ledger: LedgerFixture, message: string): FinanceAssistantToolSnapshot {
  return buildChatSnapshot({
    projection: ledger.projection,
    userId: ledger.userId,
    overrides: [],
    message,
    now: new Date(ledger.now),
    calendar: createCalendar(ledger.timeZone),
  });
}
