import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import type { MinorAmount } from '@repo/types';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text, useNameLines } from '@/components/ui/text';
import { WalletBadge } from '@/components/wallets/wallet-icon';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { minorToNumber } from '@/lib/finance/money';
import { openSheet } from '@/lib/sheet/sheet-store';
import {
  createBalanceCorrection,
  deleteTransaction,
} from '@/lib/supabase/transactions';
import { confirmWalletBalance } from '@/lib/supabase/wallets';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { correctBalance } from '@repo/core';
import type { WalletAlertLink } from '@/lib/wallets/wallet-link';
import { walletMeta } from '@/lib/wallets/wallet-meta';
import { currencySymbol, type FinanceWallet, formatMoney, formatSignedMoney, walletInk, walletTint } from '@repo/core';

/**
 * Asks for the real balance in the balance sheet. A different balance writes one balance
 * correction and shows the toast with Undo; the same balance only marks it checked.
 */
async function correctWalletBalance(wallet: FinanceWallet, balanceMinor: MinorAmount) {
  const typed = await openSheet({
    kind: 'balance',
    currency: wallet.currency,
    balanceMinor,
  });
  if (typed === null) return;
  const previousCheck = wallet.balanceConfirmedAt;
  confirmWalletBalance(wallet.id);
  const correction = correctBalance(
    { balance: minorToNumber(balanceMinor) },
    minorToNumber(typed),
  );
  if (!correction) {
    showToast({ text: 'Balance checked' });
    return;
  }
  try {
    const created = await createBalanceCorrection(wallet.id, correction);
    showToast({
      text: `Correction ${formatSignedMoney(correction.type, correction.amountMinor, wallet.currency)} added`,
      undo: () => {
        void deleteTransaction(created.id);
        confirmWalletBalance(wallet.id, previousCheck);
      },
    });
  } catch (error) {
    showToast({
      text: error instanceof Error ? error.message : "Couldn't save that",
      tone: 'removed',
    });
  }
}

/** "RM2,281.80" as SX8-11 splits it: the symbol and the cents at 40% of the digits, raised by a tenth. */
function SplitBalance({ balanceMinor, currency, ink }: { balanceMinor: MinorAmount; currency: string; ink: string }) {
  const big = 40;
  const small = Math.round(big * 0.4);
  const raised = Math.round(big * 0.1);
  const text = formatMoney(balanceMinor, currency);
  const symbol = currencySymbol(currency);
  const at = text.indexOf(symbol);
  const [whole, cents] = text.slice(at + symbol.length).split('.');
  const side = { fontSize: small, lineHeight: small, marginTop: raised, letterSpacing: -0.01 * small };
  return (
    <View
      testID={tid('wallet', 'balance', 'amount')}
      className="min-w-0 flex-shrink flex-row items-start"
      accessible
      accessibilityLabel={text}
    >
      <Text
        className={`font-display-bold ${ink}`}
        style={[side, { marginRight: 2 }]}
      >
        {text.slice(0, at + symbol.length)}
      </Text>
      <Text
        className={`font-display-bold ${ink}`}
        style={{ fontSize: big, lineHeight: big, letterSpacing: -0.035 * big, fontVariant: ['tabular-nums'] }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {whole}
      </Text>
      {cents ? (
        <Text
          className={`font-display-bold ${ink}`}
          style={side}
        >
          .{cents}
        </Text>
      ) : null}
    </View>
  );
}

const INK_CLASS = { 'on-category': 'text-on-category', foreground: 'text-foreground' } as const;

const NO_APP: WalletAlertLink = { notificationPackage: null, notificationAppLabel: null, notificationAccountHint: null };

/**
 * SX8-11's hero on the wallet's band: its type badge, name and type line, then the split balance
 * with the correction pencil. The balance and the pencil open the balance sheet.
 */
export function WalletHero({
  wallet,
  balanceMinor,
  link,
  openBalance,
  saysApp = true,
}: {
  wallet: FinanceWallet;
  balanceMinor: MinorAmount;
  link: WalletAlertLink;
  /** Opens the balance sheet on arrival, for the Home check-in's Fix it. */
  openBalance: boolean;
  /** False where a row below already names the app, as the guide's Alerts from does. */
  saysApp?: boolean;
}) {
  const tokens = useThemeTokens();
  const nameLines = useNameLines();
  const currency = wallet.currency;
  const ink = INK_CLASS[walletInk(walletTint(wallet.cardStyleId, wallet.type))];
  const correct = () => void correctWalletBalance(wallet, balanceMinor);

  const asked = useRef(false);
  useEffect(() => {
    if (!openBalance || asked.current) return;
    asked.current = true;
    correct();
  });

  const balance = formatMoney(balanceMinor, currency);
  return (
    <View className="gap-6 pt-1.5">
      <View className="flex-row items-center gap-2.5">
        <WalletBadge
          wallet={wallet}
          app={link.notificationPackage}
          size={40}
          radius={12}
          tileClassName="bg-primary-foreground"
          glyphSize={22}
          glyphColor={tokens.primary}
        />
        <View className="min-w-0 flex-1">
          <Text
            testID={tid('wallet', 'name')}
            variant="cardTitle"
            className={ink}
            numberOfLines={nameLines}
          >
            {wallet.name}
          </Text>
          <Text
            variant="meta"
            className={ink}
            numberOfLines={1}
          >
            {walletMeta(wallet.type, currency, saysApp ? link : NO_APP)}
          </Text>
        </View>
      </View>

      <Press
        testID={tid('wallet', 'balance', 'edit')}
        accessibilityLabel={`Edit amount, ${balance}`}
        pressedClassName=""
        className="flex-row items-end justify-between gap-3"
        onPress={correct}
      >
        <SplitBalance
          balanceMinor={balanceMinor}
          currency={currency}
          ink={ink}
        />
        <View
          pointerEvents="none"
          className="h-10 w-10 items-center justify-center rounded-full bg-card"
        >
          <IconSymbol
            name="pencil-outline"
            size={18}
            color={tokens.foreground}
          />
        </View>
      </Press>
    </View>
  );
}
