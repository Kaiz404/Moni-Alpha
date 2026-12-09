'use client';

import { fitTypedAmount, currencySymbol, formatMoney, PICKABLE_WALLET_COLOURS, pickedWalletColour, WALLET_COLOURS, WALLET_TYPES, walletColour, walletTint, type FinanceWallet } from '@repo/core';
import { DEFAULT_WALLET_FINISH, walletFinishes, walletFinishIds, type WalletFinish } from '@repo/design';
import type { CreateWallet, MinorAmount, WalletType } from '@repo/types';
import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { AmountInput } from '@/components/controls/amount-input';
import { Select } from '@/components/controls/select';
import { Glyph } from '@/components/ledger/glyph';
import { currencyChoices, parseBalance } from '@/lib/currencies';
import { WalletBadge } from './wallet-badge';
import { FinishLayer } from './wallet-finish';

/** New wallet or Edit wallet as typed; it lives with the screen so a resize keeps it. */
export type WalletDraft = { name: string; type: WalletType; currency: string; balance: string; colourId: string; finish: WalletFinish };

export function newWalletDraft(currency: string): WalletDraft {
  return { name: '', type: 'bank', currency, balance: '', colourId: WALLET_COLOURS[1].id, finish: DEFAULT_WALLET_FINISH };
}

export function editWalletDraft(wallet: FinanceWallet): WalletDraft {
  const known = WALLET_COLOURS.some((colour) => colour.id === wallet.cardStyleId);
  return {
    name: wallet.name,
    type: (WALLET_TYPES.some((type) => type.value === wallet.type) ? wallet.type : 'bank') as WalletType,
    currency: wallet.currency,
    balance: '',
    colourId: known ? wallet.cardStyleId! : WALLET_COLOURS[0].id,
    finish: wallet.finish,
  };
}

/** New wallet's Create wallet: the wallet as typed, with the colour and finish it wears. */
export function walletToCreate(draft: WalletDraft): CreateWallet {
  const colour = walletColour(draft.colourId);
  return {
    name: draft.name.trim(),
    type: draft.type,
    currency: draft.currency,
    initialBalanceMinor: parseBalance(draft.balance) ?? (0 as MinorAmount),
    color: colour.hex,
    icon: typeIcon(draft.type),
    cardStyleId: colour.id,
    finish: draft.finish,
  };
}

/** A wallet name's longest, on the card and on the phone. */
export const WALLET_NAME_MAX = 30;

/** The name a key leaves when renaming on the card: Enter keeps the typed one, Escape puts back the one from before, other keys go on typing (null). */
export function endRename(key: string, typed: string, before: string): string | null {
  if (key === 'Enter') return typed;
  if (key === 'Escape') return before;
  return null;
}

/** The wallet's glyph for its type. */
export function typeIcon(type: string): string {
  return WALLET_TYPES.find((option) => option.value === type)?.icon ?? 'wallet';
}

/**
 * New wallet and Edit wallet in the side panel (canvas CU-EW, A): the wallet's card at the panel's width is
 * the one place its name, type and icon show, each edited on the card. Colour and finish land on it as
 * they are picked. A wallet keeps its currency once made, and its balance moves by Edit amount on its page.
 * Linking a banking app happens on the phone; a linked wallet's badge is that app's icon once the phone uploaded it.
 */
export function WalletForm({
  editing,
  draft,
  onDraft,
  onSave,
  onClose,
  balanceMinor,
  alertsFrom,
  linked,
  finishes = false,
}: {
  editing: boolean;
  draft: WalletDraft;
  onDraft: (draft: WalletDraft) => void;
  onSave: () => void;
  onClose: () => void;
  /** Edit wallet: the balance the card shows. */
  balanceMinor?: MinorAmount | number;
  /** Edit wallet: the banking app linked to it, if any. */
  alertsFrom?: string | null;
  /** Edit wallet: the wallet as saved, whose linked app's icon is its badge. */
  linked?: { userId: string; notificationPackage: string | null };
  /** New wallet and Edit wallet offer a finish once the server keeps one. */
  finishes?: boolean;
}) {
  const set = (patch: Partial<WalletDraft>) => onDraft({ ...draft, ...patch });
  const choices = useMemo(() => {
    const codes = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency') : ['MYR', 'USD', 'EUR', 'GBP', 'SGD', 'AUD'];
    return currencyChoices(codes);
  }, []);
  const name = draft.name.trim();
  const balanceOk = editing || parseBalance(draft.balance) !== null;
  const ready = Boolean(name) && balanceOk;
  const tint = `var(--color-${walletTint(draft.colourId, draft.type)})`;
  const typeLabel = WALLET_TYPES.find((option) => option.value === draft.type)?.label ?? 'Wallet';
  const nameBefore = useRef(draft.name);
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      if (ready) onSave();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };
  /** Ends the rename, not the form. */
  const nameKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    const kept = endRename(event.key, draft.name, nameBefore.current);
    if (kept === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (kept !== draft.name) set({ name: kept });
    event.currentTarget.blur();
  };

  return (
    <div className="detail-body wallet-form" role="form" aria-label={editing ? 'Edit wallet' : 'New wallet'} onKeyDown={keys}>
      <div className="detail-top">
        <button type="button" className="round-btn small phone-back" aria-label="Back" onClick={onClose}>
          <Glyph name="chevron-left" />
        </button>
        <h2 className="detail-name" style={{ flex: '1 1 auto', fontSize: 22 }}>
          {editing ? 'Edit wallet' : 'New wallet'}
        </h2>
      </div>
      <section className="wallet-face" aria-label="Card" style={{ '--wallet-tint': tint, '--finish-colour': tint } as CSSProperties}>
        <FinishLayer finish={draft.finish} />
        <div className="wallet-face-top">
          <WalletBadge wallet={linked} size={48} radius={14}>
            <span className="wallet-face-badge" data-icon={typeIcon(draft.type)} aria-hidden="true">
              <Glyph name={typeIcon(draft.type)} size={26} />
            </span>
          </WalletBadge>
          <div className="wallet-face-id">
            <label className="wallet-face-name">
              <input
                value={draft.name}
                aria-label="Wallet name"
                placeholder="Wallet name"
                maxLength={WALLET_NAME_MAX}
                autoComplete="off"
                spellCheck={false}
                onFocus={() => (nameBefore.current = draft.name)}
                onKeyDown={nameKeys}
                onChange={(event) => set({ name: event.target.value })}
              />
              <Glyph name="pencil-outline" size={18} className="wallet-face-pencil" />
            </label>
            <Select
              label="Type"
              className="wallet-face-pill press"
              value={draft.type}
              options={WALLET_TYPES.map((option) => ({ value: option.value as WalletType, label: option.label, lead: <Glyph name={option.icon} size={18} /> }))}
              onChange={(type) => set({ type })}
            >
              {typeLabel}
              <Glyph name="chevron-down" size={16} />
            </Select>
          </div>
          {editing ? (
            <span className="wallet-face-currency" aria-label={`Currency, ${draft.currency}. A wallet keeps its currency.`}>
              {draft.currency}
              <Glyph name="lock-outline" size={14} />
            </span>
          ) : (
            <Select
              label="Currency"
              className="wallet-face-currency wallet-face-pill press"
              align="end"
              value={draft.currency}
              options={(choices.some((choice) => choice.code === draft.currency) ? choices : [{ code: draft.currency, name: draft.currency }, ...choices]).map((choice) => ({
                value: choice.code,
                label: choice.name === choice.code ? choice.code : `${choice.code} ${choice.name}`,
              }))}
              onChange={(currency) => set({ currency, balance: fitTypedAmount(draft.balance, currency) })}
            >
              {draft.currency}
              <Glyph name="chevron-down" size={16} />
            </Select>
          )}
        </div>
        {editing ? (
          <span className="wallet-face-balance num">{formatMoney(balanceMinor ?? 0, draft.currency)}</span>
        ) : (
          <label className="wallet-face-balance wallet-face-amount num">
            {currencySymbol(draft.currency)}
            <AmountInput
              currency={draft.currency}
              className="wallet-face-balance num"
              value={draft.balance}
              aria-label={`Starting balance in ${draft.currency}`}
              aria-invalid={!balanceOk || undefined}
              onValue={(balance) => set({ balance })}
            />
          </label>
        )}
      </section>
      <div className="wallet-pick">
        <span id="wallet-colour-label" className="caps">
          Colour
        </span>
        <div className="wallet-rail wallet-colours" role="radiogroup" aria-labelledby="wallet-colour-label">
          {PICKABLE_WALLET_COLOURS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={option.id === pickedWalletColour(draft.colourId)}
              aria-label={option.label}
              className="wallet-swatch press"
              style={{ background: `var(--color-${option.tint})` }}
              onClick={() => set({ colourId: option.id })}
            />
          ))}
        </div>
      </div>
      {finishes && (
        <div className="wallet-pick">
          <span id="wallet-finish-label" className="caps">
            Finish
          </span>
          <RadioGroup
            aria-labelledby="wallet-finish-label"
            className="wallet-rail wallet-finishes"
            value={draft.finish}
            onValueChange={(next) => next && set({ finish: next as WalletFinish })}
            style={{ '--finish-colour': tint } as CSSProperties}
          >
            {walletFinishIds.map((id) => (
              <Radio key={id} value={id} aria-label={walletFinishes[id].name} className="wallet-finish-option press">
                <span className="wallet-finish-swatch">
                  <FinishLayer finish={id} />
                </span>
                <span className="wallet-finish-name">{walletFinishes[id].name}</span>
              </Radio>
            ))}
          </RadioGroup>
        </div>
      )}
      {editing && (
        <>
          <p className="meta wallet-note">
            <Glyph name="bell-outline" size={16} />
            {alertsFrom ? `Alerts from ${alertsFrom} land here. Change the app on your phone.` : 'No bank alerts land here. Link a banking app on your phone.'}
          </p>
          <p className="meta wallet-note">
            <Glyph name="information-outline" size={16} />
            To fix the balance, use Edit amount on the wallet. Moni adds a correction so your history still adds up.
          </p>
        </>
      )}
      <span style={{ flex: '1 1 auto' }} />
      <button type="button" className="btn btn-ink press wallet-save" disabled={!ready} onClick={onSave}>
        {editing ? 'Save changes' : 'Create wallet'}
        <span className="kbd kbd-on-ink">Enter</span>
      </button>
    </div>
  );
}
