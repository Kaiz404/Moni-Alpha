import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';

/**
 * "Where you pay" (OB5-11b), Google Play's prominent disclosure before Android's background
 * location request. The line must keep saying "when the app is closed or not in use", and only
 * Turn on counts as consent.
 */
export function BackgroundLocationSheet({
  onTurnOn,
  inUseFirst,
  ...frame
}: SheetFrameProps & {
  onTurnOn: () => void;
  /** Android asks for location while in use before it opens the page with Allow all the time. */
  inUseFirst: boolean;
}) {
  const tokens = useThemeTokens();
  return (
    <Sheet
      {...frame}
      size="fit"
      title="Where you pay"
      icon={
        <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-mint-key">
          <IconSymbol
            name="map-marker-outline"
            size={26}
            color={tokens.onMintKey}
          />
        </View>
      }
      actions={
        <View className="flex-1 gap-1.5">
          <Button
            testID={tid('sheet', 'where-you-pay', 'turn-on')}
            pinned
            label="Turn on"
            onPress={onTurnOn}
          />
          <Press
            testID={tid('sheet', 'where-you-pay', 'not-now')}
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
        {"Moni records where you pay when your bank's alert arrives, even when the app is closed or not in use."}
      </Text>
      <Text className="mt-2 text-[15px] leading-[21px] text-ink-2">
        {inUseFirst ? 'Pick While using the app, then Allow all the time.' : 'Next, pick Allow all the time.'}
      </Text>
    </Sheet>
  );
}
