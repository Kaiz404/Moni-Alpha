'use client';

import { balanceIndex, currencyName, formatMoney, keptApartLine, walletGroups, walletListMeta } from '@repo/core';
import Link from 'next/link';
import { useMemo } from 'react';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { WalletBadge } from '@/components/wallets/wallet-badge';
import { useQueryParams } from '@/components/ledger/use-query-param';
import { Page } from '@/components/shell/page';
import { Block } from '@/components/states/skeleton';
import { useLedger, type Ledger } from '@/lib/ledger/use-ledger';
import { assetsAndOwed, monthChanges, walletsCsv } from '@/lib/wallets-view';
import { BalanceCard } from './balance-card';
import { CheckInCard } from './check-in-card';
import { NewWalletPanel } from './new-wallet-panel';
import { typeIcon } from './wallet-form';
import '@/components/ledger/ledger.css';
import '@/components/ledger/table-pane.css';
import './wallets.css';
import { downloadCsv } from '@/lib/download';
import { useLateArrival } from '@/components/states/grow';
import { ScreenLoadError } from '@/components/states/load-error';
import { loadState } from '@/lib/ledger/load-state';

function Frame({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Page title="Wallets" crumb={{ label: 'Home', href: '/home' }} phone="pushed" back="/home" actions={actions}>
      {children}
    </Page>
  );
}

/** All wallets (V2H-Wallets on the web), from the sidebar, a wallet card's page or the phone's net worth. */
export function WalletsScreen() {
  const ledger = useLedger();
  const late = useLateArrival(ledger.loaded);
  const state = loadState(ledger, ['wallets', 'transactions'], false);
  if (state === 'failed') {
    return (
      <Frame>
        <ScreenLoadError label="Wallets" what="your wallets" />
      </Frame>
    );
  }
  if (state === 'loading') return <WalletsBlocks ledger={ledger} />;
  return <WalletsLoaded ledger={ledger} late={late} />;
}

/**
 * All wallets' first load (W2-States): Download CSV waits disabled, New wallet opens its pane once the rows land, the chart draws its grid and dates, and
 * one currency's wallets wait in blocks. The check-in is left out: it asks about a wallet the rows pick, and grows in.
 */
function WalletsBlocks({ ledger }: { ledger: Ledger }) {
  const [, setParams] = useQueryParams();
  return (
    <Frame
      actions={
        <>
          <button type="button" className="btn btn-out press" data-only="sidebar rail rail-one-column" disabled>
            <Glyph name="tray-arrow-down" size={18} />
            Download CSV
          </button>
          <button type="button" className="btn btn-ink press" onClick={() => setParams({ new: 'wallet' }, 'push')}>
            <Glyph name="plus" size={18} />
            New wallet
          </button>
        </>
      }
    >
      <div className="ledger" data-screen="wallets" aria-busy="true">
        <div className="ledger-main">
          <BalanceCard rangePref="net_worth_range"
            ledger={ledger}
            index={null}
            series="total"
            currency={ledger.currency}
            label="Net worth"
            head={
              <div className="balance-titles">
                <span className="caps">Net worth</span>
                <span className="balance-total num">
                  <Block w={190} h={30} />
                </span>
              </div>
            }
          />
          <WalletGroupBlocks />
        </div>
      </div>
    </Frame>
  );
}

export function WalletGroupBlocks() {
  return (
    <section className="card wallet-group" aria-label="Wallets">
      <div className="wallet-group-head" data-block="wallet-group-head">
        <span className="caps">
          <Block w={150} h={11} />
        </span>
        <span className="num wallet-group-total">
          <Block w={88} h={13} />
        </span>
      </div>
      <div className="wallet-cols" data-only="sidebar rail rail-one-column" aria-hidden="true">
        <span>Wallet</span>
        <span>This month</span>
        <span>Balance</span>
      </div>
      <ul className="wallet-lines">
        {[128, 112, 72].map((width, index) => (
          <li key={index}>
            <span className="wallet-line" data-block="wallet-line">
              <Block shape="circle" h={42} />
              <span className="row-text">
                <span className="row-title">
                  <Block w={width} h={14} />
                </span>
                <span className="row-meta-text">
                  <Block w={width - 24} h={12} />
                </span>
              </span>
              <span className="num wallet-change" data-only="sidebar rail rail-one-column">
                <Block w={80} h={13} />
              </span>
              <span className="num wallet-line-balance">
                <Block w={88} h={15} />
              </span>
              <span />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WalletsLoaded({ ledger, late }: { ledger: Ledger; late: boolean }) {
  const { wallets, balances, currency, transactions, now, calendar } = ledger;
  const [, setParams] = useQueryParams();
  const groups = useMemo(() => walletGroups(wallets, balances, currency), [wallets, balances, currency]);
  const main = groups.find((group) => group.main);
  const changes = useMemo(() => monthChanges(transactions, now, calendar), [transactions, now, calendar]);
  const linked = useMemo(() => new Set(wallets.filter((wallet) => wallet.notificationPackage).map((wallet) => wallet.id)), [wallets]);
  const index = useMemo(
    () =>
      balanceIndex({
        now,
        calendar,
        wallets: (main?.wallets ?? []).map((wallet) => ({ id: wallet.id, balanceMinor: Number(balances[wallet.id] ?? 0), createdAt: wallet.createdAt })),
        transactions: transactions.filter((transaction) => transaction.currency === currency),
      }),
    [main, balances, transactions, now, calendar, currency],
  );
  const { assetsMinor, owedMinor } = assetsAndOwed(main, balances);

  const startNew = () => setParams({ new: 'wallet' }, 'push');

  const actions = (
    <>
      <button type="button" className="btn btn-out press" data-only="sidebar rail rail-one-column" onClick={() => downloadCsv('moni-wallets.csv', walletsCsv(groups, balances, changes, linked))}>
        <Glyph name="tray-arrow-down" size={18} />
        Download CSV
      </button>
      <button type="button" className="btn btn-ink press" onClick={startNew}>
        <Glyph name="plus" size={18} />
        New wallet
      </button>
    </>
  );

  return (
    <Frame actions={actions}>
      <div className="ledger" data-screen="wallets">
        <div className="ledger-main">
          <BalanceCard rangePref="net_worth_range"
            ledger={ledger}
            index={index}
            series="total"
            currency={currency}
            label="Net worth"
            head={
              <div className="balance-titles">
                <span className="caps">Net worth</span>
                <span className="balance-total num" data-net-worth={main?.totalMinor ?? 0}>
                  {formatMoney(main?.totalMinor ?? 0, currency)}
                </span>
                {owedMinor > 0 && (
                  <span className="meta num balance-split" data-only="sidebar rail rail-one-column">
                    {formatMoney(assetsMinor, currency)} in your wallets, {formatMoney(owedMinor, currency)} owed on cards
                  </span>
                )}
              </div>
            }
          />
          <CheckInCard ledger={ledger} only="sidebar rail rail-one-column" appear={late} />
          {groups.map((group) => {
            const { name } = currencyName(group.currency);
            return (
              <section key={group.currency} className="card wallet-group" aria-label={name}>
                <div className="wallet-group-head" data-block="wallet-group-head">
                  <span className="caps">{group.main ? `${name}, main currency` : name}</span>
                  <span className="num wallet-group-total">{formatMoney(group.totalMinor, group.currency)}</span>
                </div>
                <div className="wallet-cols" data-only="sidebar rail rail-one-column" aria-hidden="true">
                  <span>Wallet</span>
                  <span>This month</span>
                  <span>Balance</span>
                </div>
                <ul className="wallet-lines">
                  {group.wallets.map((wallet) => {
                    const change = changes[wallet.id] ?? 0;
                    return (
                      <li key={wallet.id}>
                        <Link href={`/home/wallets/${wallet.id}`} className="wallet-line press" data-block="wallet-line" data-wallet={wallet.id}>
                          <WalletBadge wallet={wallet} size={42} radius={21}>
                            <Bubble mdi icon={wallet.icon ?? typeIcon(wallet.type)} color={wallet.color} size={42} glyph={20} />
                          </WalletBadge>
                          <span className="row-text">
                            <span className="row-title">{wallet.name}</span>
                            <span className="row-meta-text">{walletListMeta(wallet, group.main, linked.has(wallet.id))}</span>
                          </span>
                          <span className="num wallet-change" data-only="sidebar rail rail-one-column" data-tone={change > 0 ? 'good' : undefined}>
                            {change === 0 ? '–' : `${change > 0 ? '+' : ''}${formatMoney(change, wallet.currency)}`}
                          </span>
                          <span className="num wallet-line-balance">{formatMoney(balances[wallet.id] ?? 0, wallet.currency)}</span>
                          <Glyph name="chevron-right" size={20} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {!group.main && (
                  <p className="meta kept-apart">
                    <Glyph name="information-outline" size={16} />
                    {keptApartLine(group.currency, currency)}
                  </p>
                )}
              </section>
            );
          })}
          <button type="button" className="add-wallet press" onClick={startNew}>
            <span className="add-wallet-plus">
              <Glyph name="plus" size={20} />
            </span>
            <span className="row-text">
              <span className="row-title">Add a wallet</span>
              <span className="row-meta-text">Bank, cash, e-wallet or card</span>
            </span>
            <Glyph name="chevron-right" size={20} />
          </button>
        </div>
        <NewWalletPanel ledger={ledger} back="Wallets" />
      </div>
    </Frame>
  );
}
