/**
 * The colours a wallet can take on the phone. Each colour's id, label, stored hex and tint come from
 * `@repo/core`'s `WALLET_COLOURS`, which the web shares; the card, its swatch and its bubble all wear
 * the tint, and the hex is what `wallets.color` keeps.
 */

import { WALLET_COLOURS } from '@repo/core';

import type { BubbleTint } from '@/components/ui/nav-row';

export type WalletCardStyle = {
  id: string;
  label: string;
  /** The hex `wallets.color` stores for this colour. */
  swatchHex: string;
  /** The v2 pastel the wallet's card, swatch and bubble wear. */
  tint: BubbleTint;
};

export const WALLET_CARD_STYLES: WalletCardStyle[] = WALLET_COLOURS.map(({ hex, ...rest }) => ({
  ...rest,
  swatchHex: hex,
}));

export const DEFAULT_WALLET_CARD_STYLE_ID = WALLET_CARD_STYLES[0].id;

/** Looks up a style by id, gracefully falling back if a preset is ever retired. */
export function getWalletCardStyle(id: string | null | undefined): WalletCardStyle {
  return (
    WALLET_CARD_STYLES.find((style) => style.id === id) ??
    WALLET_CARD_STYLES.find((style) => style.id === DEFAULT_WALLET_CARD_STYLE_ID)!
  );
}
