import { View, type GestureResponderEvent } from 'react-native';

import {
  IconSymbol,
  type IconSymbolName,
} from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import type { TestId } from '@/lib/test-ids';

/** A 44 circle tightens to 16 corners under the finger (V2F-Components "Icon button"). */
const PRESSED_CORNERS = { rest: 22, pressed: 16 };

/** The 44 circle reaches the 48 dp Android touch target. */
const TOUCH_SLOP = 2;

type HeaderIconButtonProps = {
  testID: TestId;
  icon: IconSymbolName;
  accessibilityLabel: string;
  onPress: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  /** Selected, as V2F-Components draws it: Ink fill and edge, cream glyph (a toggled filter or the map's list view). */
  active?: boolean;
  /** Back and close draw at 22; every other header glyph at 20. */
  glyphSize?: 20 | 22;
  /** A card fill instead of the hairline, for a header on a coloured band (a wallet page). */
  filled?: boolean;
  /** A soft cream fill on the Mint field, as Home's avatar sits (today's summary). */
  onField?: boolean;
};

/** The 44 hairline circle used for every header action. */
export function HeaderIconButton({
  testID,
  icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  active = false,
  glyphSize = 20,
  filled = false,
  onField = false,
}: HeaderIconButtonProps) {
  const tokens = useThemeTokens();
  const edge = onField
    ? 'border-transparent bg-on-field/15'
    : disabled
    ? 'border-sand-light'
    : active
      ? 'border-primary bg-primary'
      : filled
        ? 'border-card bg-card'
        : 'border-hairline';
  return (
    <Press
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }}
      radius={PRESSED_CORNERS}
      hitSlop={TOUCH_SLOP}
      pressedClassName={active ? 'bg-primary-pressed' : 'bg-sand'}
      className={`h-11 w-11 items-center justify-center border-[1.5px] ${edge}`}
    >
      <View pointerEvents="none">
        <IconSymbol
          name={icon}
          size={glyphSize}
          color={
            onField
              ? tokens.onField
              : disabled
              ? tokens.muted
              : active
                ? tokens.primaryForeground
                : tokens.foreground
          }
        />
      </View>
    </Press>
  );
}
