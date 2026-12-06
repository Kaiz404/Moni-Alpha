import { Canvas } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { walletFinishes, walletFinishIds, type WalletFinish } from '@repo/design';

import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { FinishArt } from '@/components/wallets/finish-art';
import { tid } from '@/lib/test-ids';
import { useMotionClock } from '@/lib/theme/motion-clock';

const SWATCH_HEIGHT = 44;

/**
 * CU-Wallets W1: Edit wallet's Finish, under Colour. Eight small cards in the wallet's colour, four
 * to a row, each named; the pick ringed in Ink. Shine and Holo share one clock that runs while the
 * form has focus.
 */
export function WalletFinishPicker({
  value,
  color,
  onChange,
}: {
  value: WalletFinish;
  color: string;
  onChange: (finish: WalletFinish) => void;
}) {
  const clock = useMotionClock(useIsFocused());
  return (
    <View className="gap-2.5">
      <Text className="text-[13px] leading-[18px] text-muted">Finish</Text>
      <View
        accessibilityRole="radiogroup"
        className="flex-row flex-wrap gap-y-3"
      >
        {walletFinishIds.map((finish) => (
          <FinishSwatch
            key={finish}
            finish={finish}
            color={color}
            clock={clock}
            selected={finish === value}
            onPress={() => {
              Keyboard.dismiss();
              onChange(finish);
            }}
          />
        ))}
      </View>
    </View>
  );
}

function FinishSwatch({
  finish,
  color,
  clock,
  selected,
  onPress,
}: {
  finish: WalletFinish;
  color: string;
  clock: SharedValue<number>;
  selected: boolean;
  onPress: () => void;
}) {
  const [width, setWidth] = useState(0);
  return (
    <Press
      testID={tid('wallet', 'finish', finish)}
      accessibilityRole="radio"
      accessibilityLabel={walletFinishes[finish].name}
      accessibilityState={{ selected }}
      pressedClassName=""
      className="w-1/4 items-center gap-1.5 px-1"
      onPress={onPress}
    >
      <View
        className={`w-full rounded-[16px] border-2 p-[2px] ${selected ? 'border-foreground' : 'border-transparent'}`}
      >
        <View
          className="w-full overflow-hidden rounded-[12px]"
          style={{ height: SWATCH_HEIGHT, backgroundColor: color }}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {width > 0 && finish !== 'plain' ? (
            <Canvas
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, top: 0, width, height: SWATCH_HEIGHT }}
            >
              <FinishArt
                finish={finish}
                color={color}
                width={width}
                height={SWATCH_HEIGHT}
                clock={clock}
              />
            </Canvas>
          ) : null}
        </View>
      </View>
      <Text
        className={`text-[13px] leading-4 ${selected ? 'font-display-bold text-foreground' : 'font-display-semibold text-muted'}`}
      >
        {walletFinishes[finish].name}
      </Text>
    </Press>
  );
}
