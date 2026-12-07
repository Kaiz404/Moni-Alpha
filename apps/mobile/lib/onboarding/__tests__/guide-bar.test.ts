import { guideBar, screenAfter } from '../guide-bar';

const none = { walletName: null, alerts: null };

describe('the guide bar', () => {
  it('points at New wallet, then the +, then the wallet card, on Home only', () => {
    expect(guideBar('wallet_made', 'home', none)).toEqual({ text: 'Start with a wallet', glow: 'home.new-wallet', button: null });
    expect(guideBar('wallet_made', 'budget', none)).toBe(null);
    expect(guideBar('first_entry', 'home', none)).toEqual({ text: 'Add what you bought last', glow: 'nav.plus', button: null });
    expect(guideBar('alerts', 'home', none)).toEqual({ text: 'Tap your wallet to turn on alerts', glow: 'home.first-wallet', button: null });
    expect(guideBar('alerts', 'home', { walletName: 'Maybank', alerts: null })?.text).toBe('Tap Maybank to turn on alerts');
  });

  it('names the wallet on its own page and offers Later', () => {
    expect(guideBar('alerts', 'wallet', { walletName: 'Maybank', alerts: null })).toEqual({
      text: 'Turn on alerts from Maybank',
      glow: 'wallet.alerts',
      button: { label: 'Later', action: { kind: 'later' } },
    });
  });

  it('opens the tour from Home with what alerts became', () => {
    expect(guideBar('tour_activity', 'home', { walletName: null, alerts: 'done' })).toEqual({
      text: 'Alerts are on',
      glow: null,
      button: { label: 'Next', action: { kind: 'go', stop: 'tour_activity' } },
    });
    expect(guideBar('tour_activity', 'home', { walletName: null, alerts: 'skipped' })?.text).toBe('Now a quick look around');
  });

  it('passes each stop on its own tab and ends on Done at the Ask box', () => {
    expect(guideBar('tour_activity', 'activity', none)).toEqual({
      text: 'Every transaction, in one list',
      glow: null,
      button: { label: 'Next', action: { kind: 'pass', stop: 'tour_activity' } },
    });
    expect(guideBar('tour_budget', 'budget', none)?.text).toBe('Plan what you spend each month');
    expect(guideBar('tour_debts', 'debts', none)?.text).toBe('Keep track of who owes who');
    expect(guideBar('tour_ask_moni', 'home', none)).toEqual({
      text: 'Ask Moni anything about your money',
      glow: 'home.ask',
      button: { label: 'Done', action: { kind: 'pass', stop: 'tour_ask_moni' } },
    });
  });

  it('sends a stop seen from another tab to its own tab', () => {
    expect(guideBar('tour_budget', 'activity', none)).toEqual({
      text: 'Plan what you spend each month',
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
