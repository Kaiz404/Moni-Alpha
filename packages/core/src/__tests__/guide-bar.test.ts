import { describe, expect, it } from 'vitest';

import { guideBar, momentFor, screenAfter } from '../guide-bar';

const none = { walletName: null, alerts: null, platform: 'android' } as const;

describe('the guide bar', () => {
  it('points at New wallet, then the +, then the wallet card, on Home only', () => {
    expect(guideBar('wallet_made', 'home', none)).toEqual({ text: 'Start with a wallet', glow: 'home.new-wallet', button: null });
    expect(guideBar('wallet_made', 'budget', none)).toBe(null);
    expect(guideBar('first_entry', 'home', none)).toEqual({ text: 'Add what you bought last', glow: 'nav.plus', button: null });
    expect(guideBar('alerts', 'home', none)).toEqual({ text: 'Tap your wallet to turn on alerts', glow: 'home.first-wallet', button: null });
    expect(guideBar('alerts', 'home', { ...none, walletName: 'Maybank' })?.text).toBe('Tap Maybank to turn on alerts');
  });

  it("asks for alerts on the wallet's own page and offers Later", () => {
    expect(guideBar('alerts', 'wallet', { ...none, walletName: 'Maybank' })).toEqual({
      text: 'Turn on alerts',
      glow: 'wallet.alerts',
      button: { label: 'Later', action: { kind: 'later' } },
    });
  });

  it('opens the tour from Home with what alerts became', () => {
    expect(guideBar('tour_activity', 'home', { ...none, alerts: 'done' })).toEqual({
      text: 'Alerts are on',
      glow: null,
      button: { label: 'Next', action: { kind: 'go', stop: 'tour_activity' } },
    });
    expect(guideBar('tour_activity', 'home', { ...none, alerts: 'skipped' })?.text).toBe('Now a quick look around');
  });

  it('opens the web tour by saying where bank alerts come from, unless the phone turned them on', () => {
    expect(guideBar('tour_activity', 'home', { ...none, platform: 'web' })?.text).toBe('Bank alerts come from the phone app');
    expect(guideBar('tour_activity', 'home', { ...none, platform: 'web', alerts: 'skipped' })?.text).toBe('Bank alerts come from the phone app');
    expect(guideBar('tour_activity', 'home', { ...none, platform: 'web', alerts: 'done' })?.text).toBe('Alerts are on');
  });

  it('passes each stop on its own tab and ends on Done at the Ask box', () => {
    expect(guideBar('tour_activity', 'activity', none)).toEqual({
      text: 'All your transactions',
      glow: null,
      button: { label: 'Next', action: { kind: 'pass', stop: 'tour_activity' } },
    });
    expect(guideBar('tour_budget', 'budget', none)?.text).toBe('Plan each month');
    expect(guideBar('tour_debts', 'debts', none)?.text).toBe('Track who owes who');
    expect(guideBar('tour_ask_moni', 'home', none)).toEqual({
      text: 'Ask Moni anything',
      glow: 'home.ask',
      button: { label: 'Done', action: { kind: 'pass', stop: 'tour_ask_moni' } },
    });
  });

  it('sends a stop seen from another tab to its own tab', () => {
    expect(guideBar('tour_budget', 'activity', none)).toEqual({
      text: 'Plan each month',
      glow: null,
      button: { label: 'Next', action: { kind: 'go', stop: 'tour_budget' } },
    });
    expect(guideBar('tour_budget', 'wallet', none)).toBe(null);
  });

  it('goes from each stop to the next stop’s tab', () => {
    expect(screenAfter('tour_activity')).toBe('budget');
    expect(screenAfter('tour_budget')).toBe('debts');
    expect(screenAfter('tour_debts')).toBe('home');
    expect(screenAfter('tour_ask_moni')).toBe('home');
  });
});

describe('guide moments', () => {
  it('celebrates the first entry once the guide moves past it', () => {
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'alerts' })).toBe('first-entry');
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'tour_activity' })).toBe('first-entry');
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'first_entry' })).toBe(null);
  });

  it('says nothing when undoing the first wallet takes the guide back', () => {
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'step', step: 'wallet_made' })).toBe(null);
  });

  it('celebrates the end only when Done leads to finishing', () => {
    expect(momentFor({ kind: 'step', step: 'tour_ask_moni' }, { kind: 'finishing' })).toBe('finished');
    expect(momentFor({ kind: 'step', step: 'tour_ask_moni' }, { kind: 'off' })).toBe(null);
  });

  it('says nothing when the guide loads, resumes or signs out', () => {
    expect(momentFor({ kind: 'off' }, { kind: 'step', step: 'alerts' })).toBe(null);
    expect(momentFor({ kind: 'loading' }, { kind: 'step', step: 'tour_budget' })).toBe(null);
    expect(momentFor(undefined, { kind: 'step', step: 'tour_budget' })).toBe(null);
    expect(momentFor({ kind: 'step', step: 'first_entry' }, { kind: 'off' })).toBe(null);
  });
});
