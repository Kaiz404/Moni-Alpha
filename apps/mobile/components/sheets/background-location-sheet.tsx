import type { SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import type { LocationRoute } from '@/lib/location/background-location';
import { isXiaomiPhone } from '@/lib/notifications/battery';

import { AskSheet } from './ask-sheet';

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
  return (
    <AskSheet
      {...frame}
      name="where-you-pay"
      title="Where you pay"
      icon="map-marker-outline"
      disc="mint"
      action={{
        part: 'turn-on',
        label: route === 'app_settings' ? 'Open settings' : 'Turn on',
        onPress: onTurnOn,
      }}
    >
      <Text className="text-[15px] leading-[21px] text-ink-2">
        {"Moni records where you pay when your bank's alert arrives, even when the app is closed or not in use."}
      </Text>
      <Text className="mt-2 text-[15px] leading-[21px] text-ink-2">
        {nextStep(route)}
      </Text>
    </AskSheet>
  );
}
