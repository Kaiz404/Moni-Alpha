import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { BRAND_COLORS } from '@/components/brand/mascot-art.generated';
import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import type { TestId } from '@/lib/test-ids';
import { springs } from '@repo/design';

type FieldButtonProps = {
  testID: TestId;
  label: string;
  icon?: IconSymbolName;
  /** Held pressed in and a little dim while what it opened runs; the label never changes (#262). */
  busy?: boolean;
  onPress: () => void;
};

const HEIGHT = 56;

/**
 * The cream capsule on the Mint field (OB5-01), where the Ink primary would sit dark on dark. Ink
 * text in both themes, since the field's cream does not flip.
 */
export function FieldButton({ testID, label, icon, busy = false, onPress }: FieldButtonProps) {
  const reduceMotion = useReducedMotion();
  const held = useSharedValue(0);
  useEffect(() => {
    held.set(withSpring(busy ? 1 : 0, springs.control));
  }, [busy, held]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - held.get() * 0.35,
    transform: [{ scale: reduceMotion ? 1 : 1 - held.get() * 0.03 }],
  }));
  return (
    <Animated.View style={style}>
      <Press
        testID={testID}
        onPress={onPress}
        disabled={busy}
        accessibilityLabel={label}
        accessibilityState={{ busy, disabled: busy }}
        radius={{ rest: HEIGHT / 2, pressed: 16 }}
        className="items-center justify-center bg-on-field px-[26px]"
        pressedClassName="bg-on-field-2"
        style={{ height: HEIGHT }}
      >
        <View className="flex-row items-center gap-2.5">
          {icon ? (
            <IconSymbol
              name={icon}
              size={20}
              color={BRAND_COLORS.ink}
            />
          ) : null}
          <Text
            className="text-[15px] leading-[21px] font-display-semibold"
            style={{ color: BRAND_COLORS.ink }}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      </Press>
    </Animated.View>
  );
}
