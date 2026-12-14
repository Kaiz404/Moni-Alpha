import { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  View,
  useWindowDimensions,
  type ViewInstance,
} from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press, PressRows } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { scrubStep } from '@/lib/haptics';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';
import { springs } from '@repo/design';

/** The menu's `rise`: up 8 and fade in on the sheet spring, as the header menu does. */
const RISE = FadeInUp.springify()
  .stiffness(springs.sheet.stiffness)
  .damping(springs.sheet.damping)
  .mass(springs.sheet.mass)
  .withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] });

/** `0 16 40 rgba(11,36,24,0.28)` from tokens.md § Home field and hero. */
const SHADOW = {
  elevation: 14,
  shadowColor: '#0B2418',
  shadowOpacity: 0.28,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 16 },
};

/** Android's 48 dp touch target, reached by hitSlop above and below the capsule (#245). */
const TOUCH = 48;

type Look = {
  height: number;
  padding: { left: number; right: number };
  label: string;
  caret: number;
  /** Space between the trigger's bottom and the menu. */
  drop: number;
};

const LOOKS: Record<'field' | 'card', Look> = {
  field: {
    height: 40,
    padding: { left: 16, right: 12 },
    label: 'text-[15px] leading-[20px]',
    caret: 16,
    drop: 8,
  },
  card: {
    height: 34,
    padding: { left: 14, right: 10 },
    label: 'text-[14px] leading-[18px]',
    caret: 14,
    drop: 6,
  },
};

/**
 * A period picker: a capsule that names the period and opens a menu of the rest under it, right
 * aligned. On the Mint field (`field`) it is the hero's Today dropdown; on a card it is a Sand capsule.
 */
export function PeriodMenu<P extends string>({
  name,
  tone,
  options,
  value,
  onChange,
}: {
  name: 'period' | 'by-category';
  tone: 'field' | 'card';
  options: readonly { value: P; label: string }[];
  value: P;
  onChange: (value: P) => void;
}) {
  const tokens = useThemeTokens();
  const look = LOOKS[tone];
  const window = useWindowDimensions();
  const trigger = useRef<ViewInstance>(null);
  const [anchor, setAnchor] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const label =
    options.find((option) => option.value === value)?.label ?? '';
  const open = () =>
    trigger.current?.measureInWindow((x, y, width, height) =>
      setAnchor({
        top: y + height + look.drop,
        right: window.width - x - width,
      }),
    );
  const close = () => setAnchor(null);
  const pick = (next: P) => {
    close();
    if (next === value) return;
    scrubStep();
    onChange(next);
  };
  const onField = tone === 'field';
  return (
    <>
      <View
        ref={trigger}
        collapsable={false}
      >
        <Press
          testID={tid('home', name)}
          accessibilityRole="button"
          accessibilityLabel={`${label}, change period`}
          accessibilityState={{ expanded: anchor !== null }}
          onPress={open}
          hitSlop={{
            top: (TOUCH - look.height) / 2,
            bottom: (TOUCH - look.height) / 2,
          }}
          radius={{ rest: look.height / 2, pressed: look.height / 2 }}
          pressedClassName={onField ? 'bg-transparent' : undefined}
          className="flex-row items-center"
          style={{
            height: look.height,
            gap: onField ? 6 : 4,
            paddingLeft: look.padding.left,
            paddingRight: look.padding.right,
            backgroundColor: onField
              ? withAlpha(tokens.onField, anchor ? 0.22 : 0.12)
              : tokens.sand,
          }}
        >
          <Text
            className={`font-display-semibold ${look.label} ${onField ? 'text-on-field' : 'text-foreground'}`}
          >
            {label}
          </Text>
          <IconSymbol
            name="menu-down"
            size={look.caret}
            color={onField ? tokens.onField2 : tokens.ink2}
          />
        </Press>
      </View>
      <Modal
        visible={anchor !== null}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
      >
        <Pressable
          testID={tid('home', name, 'close')}
          accessibilityLabel="Close menu"
          className="absolute inset-0"
          onPress={close}
        />
        {anchor ? (
          <Animated.View
            entering={RISE}
            exiting={FadeOut.duration(120)}
            accessibilityRole="menu"
            className={`absolute w-[200px] rounded-[22px] bg-card py-1.5 ${onField ? '' : 'border border-hairline'}`}
            style={[{ top: anchor.top, right: anchor.right }, SHADOW]}
          >
            <PressRows>
              {options.map((option) => {
                const chosen = option.value === value;
                return (
                  <Press
                    key={option.value}
                    testID={tid('home', name, option.value)}
                    accessibilityState={{ selected: chosen }}
                    className="h-11 flex-row items-center justify-between pl-4 pr-3.5"
                    onPress={() => pick(option.value)}
                  >
                    <Text
                      className={`text-[15px] leading-[20px] text-foreground ${chosen ? 'font-display-bold' : 'font-display'}`}
                    >
                      {option.label}
                    </Text>
                    {chosen ? (
                      <IconSymbol
                        name="check"
                        size={20}
                        color={tokens.foreground}
                      />
                    ) : null}
                  </Press>
                );
              })}
            </PressRows>
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}
