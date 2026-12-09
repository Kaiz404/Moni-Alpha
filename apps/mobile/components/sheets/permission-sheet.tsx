import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { PermissionKind } from '@/lib/permissions/ask-for-permission';
import { tid } from '@/lib/test-ids';

const COPY: Record<PermissionKind, { title: string; line: string; icon: IconSymbolName }> = {
  microphone: {
    title: 'Moni needs the microphone',
    line: 'So you can say what you bought instead of typing it.',
    icon: 'microphone',
  },
  camera: {
    title: 'Moni needs the camera',
    line: 'So you can scan the sign-in code on the Moni website.',
    icon: 'camera-outline',
  },
  notifications: {
    title: 'Moni needs notifications',
    line: 'So Moni can remind you before a bill is due.',
    icon: 'bell-outline',
  },
};

/**
 * What a permission is for, shown when the user picks the feature and before Android's prompt
 * (`askForPermission`). Only Allow goes on to the prompt; once Android stops asking it reads Open
 * settings.
 */
export function PermissionSheet({
  permission,
  blocked,
  onAllow,
  ...frame
}: SheetFrameProps & { permission: PermissionKind; blocked: boolean; onAllow: () => void }) {
  const tokens = useThemeTokens();
  const copy = COPY[permission];
  return (
    <Sheet
      {...frame}
      size="fit"
      title={copy.title}
      icon={
        <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-mint-key">
          <IconSymbol
            name={copy.icon}
            size={26}
            color={tokens.onMintKey}
          />
        </View>
      }
      actions={
        <View className="flex-1 gap-1.5">
          <Button
            testID={tid('sheet', 'permission', blocked ? 'open-settings' : 'allow')}
            pinned
            label={blocked ? 'Open settings' : 'Allow'}
            onPress={onAllow}
          />
          <Press
            testID={tid('sheet', 'permission', 'not-now')}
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
      <Text className="text-[15px] leading-[21px] text-ink-2">{copy.line}</Text>
    </Sheet>
  );
}
