import { View } from 'react-native';
import { useUniwind } from 'uniwind';

import { Mascot } from '@/components/brand/mascot';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { RiseIn, RiseInGroup } from '@/components/ui/rise-in';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { SheetRequestOf } from '@/lib/sheet/sheet-store';
import { tid } from '@/lib/test-ids';

/**
 * A title, one short line and a few ways to go on, each a capsule row as the + chooser draws them:
 * Split's two ways (S02), and how to add a receipt.
 */
export function WaysSheet({
  request,
  onPick,
  ...frame
}: SheetFrameProps & { request: SheetRequestOf<'ways'>; onPick: (id: string) => void }) {
  const tokens = useThemeTokens();
  const dark = useUniwind().theme === 'dark';
  return (
    <Sheet
      {...frame}
      size="fit"
      title={request.title}
    >
      {request.message ? <Text className="mb-3 text-[15px] leading-[21px] text-ink-2">{request.message}</Text> : null}
      <RiseInGroup
        delay={120}
        stagger={50}
        spring="control"
      >
        <View className="gap-2 pb-2">
          {request.ways.map((way, index) => (
            <RiseIn
              key={way.id}
              index={index}
            >
              <Press
                testID={tid('sheet', 'way', way.id)}
                accessibilityLabel={way.label}
                radius={{ rest: 30, pressed: 16 }}
                className="h-[60px] flex-row items-center gap-3.5 bg-card pl-2 pr-5"
                onPress={() => onPick(way.id)}
              >
                <View
                  className={`h-11 w-11 items-center justify-center rounded-full ${way.icon === 'moni' ? 'bg-primary' : 'bg-sand'}`}
                >
                  {way.icon === 'moni' ? (
                    <Mascot
                      decorative
                      size={32}
                      variant={dark ? 'light' : 'dark'}
                    />
                  ) : (
                    <IconSymbol
                      name={way.icon}
                      size={22}
                      color={tokens.foreground}
                    />
                  )}
                </View>
                <Text
                  variant="rowTitle"
                  className="flex-1 text-foreground"
                  numberOfLines={1}
                >
                  {way.label}
                </Text>
                <IconSymbol
                  name="chevron-right"
                  size={22}
                  color={tokens.muted}
                />
              </Press>
            </RiseIn>
          ))}
        </View>
      </RiseInGroup>
    </Sheet>
  );
}
