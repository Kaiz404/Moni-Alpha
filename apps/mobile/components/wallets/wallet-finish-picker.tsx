import { Canvas } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { Keyboard, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { walletFinishes, walletFinishIds, type WalletFinish } from '@repo/design';

import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { FinishArt } from '@/components/wallets/finish-art';
import { PickRail } from '@/components/wallets/pick-rail';
import { tid } from '@/lib/test-ids';
import { useMotionClock } from '@/lib/theme/motion-clock';

const SWATCH_WIDTH = 70;
const SWATCH_HEIGHT = 46;

/**
 * CU-EW A: Edit wallet's Finish, under Colour. One side-scrolling row of 70 by 46 cards in the
 * wallet's colour, each named, the pick ringed in Ink. Shine and Holo share one clock that runs while
 * the form has focus.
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
    <PickRail
      label="Finish"
      gap={6}
      selected={walletFinishIds.indexOf(value)}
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
    </PickRail>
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
  return (
    <Press
      testID={tid('wallet', 'finish', finish)}
      accessibilityRole="radio"
      accessibilityLabel={walletFinishes[finish].name}
      accessibilityState={{ selected }}
      pressedClassName=""
      className="items-center gap-1"
      onPress={onPress}
    >
      <View
        className={`rounded-[19px] border-[2.5px] p-[2.5px] ${selected ? 'border-foreground' : 'border-transparent'}`}
      >
        <View
          className="overflow-hidden rounded-[14px]"
          style={{ width: SWATCH_WIDTH, height: SWATCH_HEIGHT, backgroundColor: color }}
        >
          {finish === 'plain' ? null : (
            <Canvas
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, top: 0, width: SWATCH_WIDTH, height: SWATCH_HEIGHT }}
            >
              <FinishArt
                finish={finish}
                color={color}
                width={SWATCH_WIDTH}
                height={SWATCH_HEIGHT}
                clock={clock}
              />
            </Canvas>
          )}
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
