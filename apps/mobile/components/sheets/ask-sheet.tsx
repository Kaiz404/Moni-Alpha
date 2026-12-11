import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';

const DISC = {
  mint: { className: 'h-[52px] w-[52px] items-center justify-center rounded-full bg-mint-key', glyph: 'onMintKey' },
  lemon: { className: 'h-[52px] w-[52px] items-center justify-center rounded-full bg-block-lemon', glyph: 'foreground' },
} as const;

/** A sheet that asks for one thing: an icon disc, a line or two, the pinned action and Not now. */
export function AskSheet({
  name,
  title,
  icon,
  disc,
  action,
  children,
  ...frame
}: SheetFrameProps & {
  /** The testID part after `sheet`. */
  name: string;
  title: string;
  icon: IconSymbolName;
  disc: keyof typeof DISC;
  action: { part: string; label: string; onPress: () => void };
  children: ReactNode;
}) {
  const tokens = useThemeTokens();
  return (
    <Sheet
      {...frame}
      size="fit"
      title={title}
      icon={
        <View className={DISC[disc].className}>
          <IconSymbol name={icon} size={26} color={tokens[DISC[disc].glyph]} />
        </View>
      }
      actions={
        <View className="flex-1 gap-1.5">
          <Button
            testID={tid('sheet', name, action.part)}
            pinned
            label={action.label}
            onPress={action.onPress}
          />
          <Press
            testID={tid('sheet', name, 'not-now')}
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
      {children}
    </Sheet>
  );
}
