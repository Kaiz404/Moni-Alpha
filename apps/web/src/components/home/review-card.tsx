'use client';

import {
  combine,
  formatMoney,
  planCaptureWallet,
  planReview,
  usualCaptures,
  type FinanceProposal, walletChoices,
  sumInCurrency,
} from '@repo/core';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Select } from '@/components/controls/select';
import { Icon } from '@/components/icon';
import { Bubble, Glyph } from '@/components/ledger/glyph';
import { commit, planContext, reviewView } from '@/lib/ledger/commit';
import { rowWhen } from '@/lib/ledger/format';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { useOnline } from '@/components/states/connection';
import { Block } from '@/components/states/skeleton';
import { RECENTLY_REVIEWED_HREF, reviewHref } from '@/lib/review-view';

const SHOWN = 3;

function waitingTotal(captures: readonly FinanceProposal[], currency: string): string {
  return `${formatMoney(sumInCurrency(captures, currency), currency)} waiting`;
}

/** W2-Home's lilac card: the newest captures with Approve in place, and "Approve all N usual". A row is the merchant, the amount and when; the alert waits in the drawer (#119). */
export function ReviewCard({ ledger }: { ledger: Ledger }) {
  const { waiting, transactions, projection, walletNames, currency, calendar, now, wallets, userId } = ledger;
  const usual = usualCaptures(waiting, transactions);
  const online = useOnline();
  // With the drawer already open, the card's links change what it shows instead of stacking history.
  const drawerOpen = useSearchParams().has('review');
  if (waiting.length === 0) return <CaughtUp />;

  const approve = (captures: readonly FinanceProposal[]) => {
    const ctx = planContext(userId);
    const view = reviewView(projection);
    commit(combine(captures.map((capture) => planReview(capture, { kind: 'approve' }, view, ctx))), (results) =>
      results.length === 1 ? `${captures[0]!.merchant ?? 'Capture'} approved` : `${results.length} approved`,
    );
  };
  const pickWallet = (capture: FinanceProposal, walletId: string) => {
    commit(planCaptureWallet(capture.id, walletId, projection, planContext(userId)), `${walletNames[walletId] ?? 'Wallet'} picked`);
  };
  const title = waiting.length === 1 ? '1 capture to review' : `${waiting.length} captures to review`;
  const left = waiting.filter((capture) => !usual.includes(capture));

  return (
    <section aria-label="Captures to review" className="card review-card" data-card="review">
      <div className="review-head" data-block="review-head">
        <div className="review-titles">
          <h2 className="card-title num">{title}</h2>
          <span className="review-sub num">{waitingTotal(waiting, currency)}</span>
        </div>
        <Link href={reviewHref()} scroll={false} replace={drawerOpen} className="review-link press" data-only="sidebar rail rail-one-column">
          Review
          <Icon name="chevron-right" size={18} />
        </Link>
        <Link href={reviewHref()} scroll={false} replace={drawerOpen} className="btn btn-ink review-pill press" data-only="phone">
          Review
          <Icon name="chevron-right" size={18} />
        </Link>
      </div>
      {!online && (
        <div className="review-offline">
          <Glyph name="cloud-off-outline" size={24} />
          <b>Review needs a connection</b>
          <span>
            The {waiting.length === 1 ? 'capture waits' : `${waiting.length} captures wait`} in MoniCat&apos;s cloud. They&apos;ll be here when you&apos;re back.
          </span>
        </div>
      )}
      <ul className="review-list" data-only="sidebar rail rail-one-column" hidden={!online}>
        {waiting.slice(0, SHOWN).map((capture) => {
          const category = capture.categoryId ? projection.categoriesById[capture.categoryId] : undefined;
          const merchant = capture.merchant ?? capture.description ?? 'Capture';
          const at = capture.transactionDate ?? capture.createdAt;
          return (
            <li key={capture.id} className="review-row" data-block="review-row">
              <Link href={reviewHref(capture.id)} scroll={false} replace={drawerOpen} className="review-row-link">
                <Bubble icon={category?.icon ?? 'help-circle-outline'} color={category?.color ?? null} size={34} glyph={17} dashed />
                <span className="row-text">
                  <span className="review-row-top">
                    <span className="row-title">{merchant}</span>
                    <span className="num row-amount">{formatMoney(capture.amountMinor ?? 0, capture.currency)}</span>
                  </span>
                  <span className="row-meta num">{rowWhen(at, now, calendar)}</span>
                </span>
              </Link>
              {capture.walletId ? (
                <button type="button" className="btn btn-key review-approve press" aria-label={`Approve ${merchant}`} onClick={() => approve([capture])}>
                  <Icon name="check" size={20} />
                </button>
              ) : (
                <Select
                  label="Wallet"
                  className="btn btn-sand review-approve press"
                  align="end"
                  triggerLabel={`Pick a wallet for ${merchant}`}
                  value={null}
                  options={walletChoices(wallets, currency)
                    .map((wallet) => ({ value: wallet.id, label: wallet.name, lead: <Bubble mdi icon={wallet.icon} color={wallet.color} size={28} glyph={15} /> }))}
                  onChange={(walletId) => pickWallet(capture, walletId)}
                >
                  <Glyph name="wallet-outline" size={20} />
                </Select>
              )}
            </li>
          );
        })}
      </ul>
      <span className="grow-space" />
      {!online ? null : usual.length > 0 ? (
        <button type="button" className="btn btn-ink approve-usual press" data-only="sidebar rail rail-one-column" data-block="review-foot" onClick={() => approve(usual)}>
          <Glyph name="check-all" size={20} />
          <span className="approve-usual-text">Approve all {usual.length} usual</span>
          <Icon name="chevron-right" size={20} />
        </button>
      ) : (
        left.length > 0 &&
        left.some((capture) => !capture.walletId) && (
          <span className="review-note motion-rise" data-only="sidebar rail rail-one-column" data-block="review-foot">
            <Glyph name="information-outline" size={18} />
            {left.find((capture) => !capture.walletId)!.merchant ?? 'A capture'} needs a wallet before it can go in.
          </span>
        )
      )}
    </section>
  );
}

function CaughtUp() {
  const drawerOpen = useSearchParams().has('review');
  return (
    <section aria-label="Captures to review" className="card review-card review-empty" data-card="review">
      <h2 className="card-title">Nothing to review</h2>
      <p className="review-sub">New captures from notifications, receipts and chat wait here until you say yes.</p>
      <span className="grow-space" />
      <Link href={RECENTLY_REVIEWED_HREF} scroll={false} replace={drawerOpen} className="review-link press">
        Recently reviewed
        <Icon name="chevron-right" size={18} />
      </Link>
    </section>
  );
}

/** Review's card before the first pull: its own head and rows, with blocks for the count, the total and three captures. */
export function ReviewCardBlocks() {
  return (
    <section aria-label="Captures to review" aria-busy="true" className="card review-card" data-card="review">
      <div className="review-head" data-block="review-head">
        <div className="review-titles review-titles-sk">
          <Block w={200} h={18} />
          <Block w={110} h={12} />
        </div>
        <Link href={reviewHref()} scroll={false} className="review-link press" data-only="sidebar rail rail-one-column">
          Review
          <Icon name="chevron-right" size={18} />
        </Link>
        <Link href={reviewHref()} scroll={false} className="btn btn-ink review-pill press" data-only="phone">
          Review
          <Icon name="chevron-right" size={18} />
        </Link>
      </div>
      <ul className="review-list" data-only="sidebar rail rail-one-column" aria-hidden="true">
        {[130, 104, 150].map((width) => (
          <li key={width} className="review-row review-row-blank" data-block="review-row">
            <span className="review-row-link">
              <Block h={34} shape="circle" />
              <span className="row-text">
                <span className="review-row-top">
                  <span className="row-title">
                    <Block w={width} h={13} />
                  </span>
                  <span className="row-amount">
                    <Block w={64} h={13} />
                  </span>
                </span>
                <span className="row-meta">
                  <Block w={64} h={10} />
                </span>
              </span>
            </span>
            <Block w={40} h={40} shape="circle" />
          </li>
        ))}
      </ul>
      <span className="grow-space" />
      <span data-only="sidebar rail rail-one-column" data-block="review-foot">
        <Block h={48} />
      </span>
    </section>
  );
}
