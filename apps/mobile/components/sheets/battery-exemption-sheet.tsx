import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { isXiaomiPhone } from '@/lib/notifications/battery';
import { tid } from '@/lib/test-ids';

/**
 * "Catch every alert" (OB5-12b): why Moni wants Unrestricted battery, before Moni's App info. HyperOS
 * names it No restrictions, under Power.
 */
export function BatteryExemptionSheet({
  onOpenSettings,
  ...frame
}: SheetFrameProps & { onOpenSettings: () => void }) {
  const tokens = useThemeTokens();
  return (
    <Sheet
      {...frame}
      size="fit"
      title="Catch every alert"
      icon={
        <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-block-lemon">
          <IconSymbol
            name="battery-charging-outline"
            size={26}
            color={tokens.foreground}
          />
        </View>
      }
      actions={
        <View className="flex-1 gap-1.5">
          <Button
            testID={tid('sheet', 'catch-every-alert', 'open-settings')}
            pinned
            label="Open settings"
            onPress={onOpenSettings}
          />
          <Press
            testID={tid('sheet', 'catch-every-alert', 'not-now')}
            accessibilityLabel="Not now"
            radius={{ rest: 22, pressed: 16 }}
            pressedClassName="bg-sand-light"
            className="h-11 items-center justify-center"
            onPress={frame.onDismiss}
          >
            <Text className="text-[15px] leading-[21px] font-display-semibold text-ink-2">
              Not now
            </Text>
          </Press>
        </View>
      }
    >
      <Text className="text-[15px] leading-[21px] text-ink-2">
        {isXiaomiPhone()
          ? 'Tap Power, then No restrictions, so payments land within seconds even while your phone sleeps.'
          : 'Set Moni to Unrestricted so payments land within seconds, even while your phone sleeps.'}
      </Text>
    </Sheet>
  );
}
