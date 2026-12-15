import type { SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { isXiaomiPhone } from '@/lib/notifications/battery';

import { AskSheet } from './ask-sheet';

/**
 * "Catch every alert" (OB5-12b): why Moni wants Unrestricted battery, before MoniCat's App info. HyperOS
 * names it No restrictions, under Power.
 */
export function BatteryExemptionSheet({
  onOpenSettings,
  ...frame
}: SheetFrameProps & { onOpenSettings: () => void }) {
  return (
    <AskSheet
      {...frame}
      name="catch-every-alert"
      title="Catch every alert"
      icon="battery-charging-outline"
      disc="lemon"
      action={{ part: 'open-settings', label: 'Open settings', onPress: onOpenSettings }}
    >
      <Text className="text-[15px] leading-[21px] text-ink-2">
        {isXiaomiPhone()
          ? 'Tap Power, then No restrictions, so payments land within seconds even while your phone sleeps.'
          : 'Set MoniCat to Unrestricted so payments land within seconds, even while your phone sleeps.'}
      </Text>
    </AskSheet>
  );
}
