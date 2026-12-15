import type { IconSymbolName } from '@/components/ui/icon-symbol';
import type { SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import type { PermissionKind } from '@/lib/permissions/ask-for-permission';

import { AskSheet } from './ask-sheet';

const COPY: Record<PermissionKind, { title: string; line: string; icon: IconSymbolName }> = {
  microphone: {
    title: 'MoniCat needs the microphone',
    line: 'So you can say what you bought instead of typing it.',
    icon: 'microphone',
  },
  camera: {
    title: 'MoniCat needs the camera',
    line: 'So you can scan the sign-in code on the MoniCat website.',
    icon: 'camera-outline',
  },
  notifications: {
    title: 'MoniCat needs notifications',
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
  const copy = COPY[permission];
  return (
    <AskSheet
      {...frame}
      name="permission"
      title={copy.title}
      icon={copy.icon}
      disc="mint"
      action={{
        part: blocked ? 'open-settings' : 'allow',
        label: blocked ? 'Open settings' : 'Allow',
        onPress: onAllow,
      }}
    >
      <Text className="text-[15px] leading-[21px] text-ink-2">{copy.line}</Text>
    </AskSheet>
  );
}
