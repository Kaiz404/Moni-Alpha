import { View } from 'react-native';

import type { IconSymbolName } from '@/components/ui/icon-symbol';
import type { SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { isXiaomiPhone, type SettingsGuide } from '@/lib/notifications/battery';

import { AskSheet } from './ask-sheet';

type Guide = { title: string; icon: IconSymbolName; why: string; steps: readonly string[] };

/**
 * What each phone setting is for and the taps that change it, read off the page Moni opens:
 * MoniCat's App info for battery (HyperOS names it No restrictions, under Power), and the
 * MIUI or HyperOS Autostart list.
 */
function guideFor(guide: SettingsGuide, xiaomi: boolean): Guide {
  switch (guide) {
    case 'battery':
      return {
        title: 'Catch every alert',
        icon: 'battery-charging-outline',
        why: 'Your phone pauses apps to save battery, and Moni misses payments while paused.',
        steps: xiaomi
          ? ['Tap Power', 'Choose No restrictions', 'Come back to MoniCat']
          : ['Tap Battery', 'Choose Unrestricted', 'Come back to MoniCat'],
      };
    case 'autostart':
      return {
        title: 'Turn on Autostart',
        icon: 'restart',
        why: 'Your phone stops MoniCat after a restart. Autostart lets Moni start again on its own.',
        steps: ['Find MoniCat in the list', 'Turn its switch on', 'Come back to MoniCat'],
      };
  }
}

/** "Catch every alert" (OB5-12b) and "Turn on Autostart": why, then the steps, before Settings opens. */
export function SettingsGuideSheet({
  guide,
  onOpenSettings,
  ...frame
}: SheetFrameProps & { guide: SettingsGuide; onOpenSettings: () => void }) {
  const { title, icon, why, steps } = guideFor(guide, isXiaomiPhone());
  return (
    <AskSheet
      {...frame}
      name={`guide-${guide}`}
      title={title}
      icon={icon}
      disc="lemon"
      action={{ part: 'open-settings', label: 'Open settings', onPress: onOpenSettings }}
    >
      <View className="gap-4">
        <Text className="text-[15px] leading-[21px] text-ink-2">{why}</Text>
        <View className="gap-2.5">
          {steps.map((step, index) => (
            <View
              key={step}
              className="flex-row items-center gap-3"
            >
              <View className="h-7 w-7 items-center justify-center rounded-full bg-sand">
                <Text className="text-[13px] leading-[18px] font-display-bold text-foreground">
                  {index + 1}
                </Text>
              </View>
              <Text className="flex-1 text-[15px] leading-[21px] font-display-semibold text-foreground">
                {step}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </AskSheet>
  );
}
