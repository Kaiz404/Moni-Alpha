import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { LocationRoute } from '@/lib/location/background-location';
import { isXiaomiPhone } from '@/lib/notifications/battery';
import { tid } from '@/lib/test-ids';

/** What the next screen shows. HyperOS names App info's Permissions row App permissions. */
function nextStep(route: LocationRoute): string {
  switch (route) {
    case 'allow_prompt':
      return 'Next, tap Allow.';
    case 'android_page':
      return 'Next, pick Allow all the time.';
    case 'ios_prompts':
      return 'Next, tap Allow While Using App, then Change to Always Allow.';
    case 'ios_settings':
      return 'Tap Location, then pick Always.';
    case 'app_settings':
      return `Tap ${isXiaomiPhone() ? 'App permissions' : 'Permissions'}, then Location, and pick Allow all the time.`;
  }
}

/**
 * "Where you pay" (OB5-11b), Google Play's prominent disclosure before Android's background
 * location request. The line must keep saying "when the app is closed or not in use", and only
 * its button counts as consent.
 */
export function BackgroundLocationSheet({
  onTurnOn,
  route,
  ...frame
}: SheetFrameProps & {
  onTurnOn: () => void;
  /** Where Allow all the time is, so the second line says exactly what the next screen shows. */
  route: LocationRoute;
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
            label={route === 'app_settings' ? 'Open settings' : 'Turn on'}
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
        {nextStep(route)}
      </Text>
    </Sheet>
  );
}
