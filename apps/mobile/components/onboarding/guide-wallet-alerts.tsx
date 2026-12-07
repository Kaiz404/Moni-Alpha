import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FinanceWallet } from '@repo/core';

import { GuideBar } from '@/components/onboarding/guide-bar';
import { GuideGlow } from '@/components/onboarding/guide-glow';
import { useGuideBar } from '@/components/onboarding/use-guide';
import { ListCard } from '@/components/ui/list-card';
import { Text } from '@/components/ui/text';
import {
  DetailRow,
  useListenerOn,
} from '@/components/wallets/wallet-sections';
import { labelForNotificationPackage } from '@/constants/notification-apps';
import { continueAlerts } from '@/lib/onboarding/alerts-step';
import { tid } from '@/lib/test-ids';
import type { WalletAlertLink } from '@/lib/wallets/wallet-link';

/**
 * OB5-11 on a wallet's own page while the guide is on alerts: Alerts from, glowing, with the one AI
 * line. Its row carries the step on from wherever it stopped.
 */
export function GuideWalletAlerts({
  wallet,
  link,
}: {
  wallet: FinanceWallet;
  link: WalletAlertLink;
}) {
  const guide = useGuideBar('wallet', wallet.name);
  const listenerOn = useListenerOn();
  const [busy, setBusy] = useState(false);
  if (!guide) return null;
  const app = link.notificationPackage
    ? (link.notificationAppLabel ??
      labelForNotificationPackage(link.notificationPackage))
    : null;
  const go = () => {
    if (busy) return;
    setBusy(true);
    void continueAlerts(wallet.id, link).finally(() =>
      setBusy(false),
    );
  };
  return (
    <View className="gap-2 pt-1">
      <Text
        variant="sectionTitle"
        className="text-foreground"
        accessibilityRole="header"
      >
        Alerts from
      </Text>
      <GuideGlow
        screen="wallet"
        target="wallet.alerts"
        radius={26}
      >
        <ListCard>
          <DetailRow
            testID={tid('guide', 'alerts')}
            icon="bell-outline"
            tint="mint"
            title={app ?? 'Link an app'}
            meta={
              app
                ? listenerOn
                  ? 'Alerts are on'
                  : 'Let Moni read alerts'
                : "Your bank's app"
            }
            onPress={go}
          />
        </ListCard>
      </GuideGlow>
      <Text
        variant="meta"
        className="mt-2 px-1 text-ink-2"
      >
        Moni uses AI providers that don&apos;t keep your data.
      </Text>
    </View>
  );
}

/** The guide bar pinned over the wallet page's bottom. */
export function GuideWalletBar({
  walletName,
}: {
  walletName: string;
}) {
  const insets = useSafeAreaInsets();
  const guide = useGuideBar('wallet', walletName);
  if (!guide) return null;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-3"
      style={{ bottom: insets.bottom + 8 }}
    >
      <GuideBar state={guide} />
    </View>
  );
}
