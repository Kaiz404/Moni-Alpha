import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  TAB_BAR_REACH,
  tabBarBottom,
} from '@/components/nav/plus-button';
import { useKeyboardUp } from '@/components/nav/tab-bar';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { springs } from '@repo/design';
import { tid } from '@/lib/test-ids';
import {
  dismissToast,
  TOAST_MS,
  undoToast,
  useToast,
  useToastFloor,
  type ShownToast,
} from '@/lib/toast/toast-store';

const RISE = 8;
const SHADOW = { boxShadow: '0 12px 32px rgba(23,24,26,0.18)' };

export function ToastHost() {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  const keyboardUp = useKeyboardUp();
  const onTabRoot = useSegments()[0] === '(tabs)';
  const floor = useToastFloor();

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') dismissToast();
    });
    return () => sub.remove();
  }, []);

  // V2F-Components "Toast with Undo": 10 above the + ring on a tab root or a page's pinned actions, else 20 above the keyboard or the bottom edge.
  const rest = onTabRoot
    ? tabBarBottom(insets.bottom) + TAB_BAR_REACH + 10
    : floor > 0
      ? insets.bottom + floor + 10
      : insets.bottom + 20;
  const lift = useAnimatedStyle(() => {
    // Android can leave the animated height at the closed keyboard's size, so the toast also asks the keyboard events.
    const up = keyboardUp ? keyboard.height.get() : 0;
    return { paddingBottom: up > 0 ? up + 20 : rest };
  });

  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 px-5"
      style={lift}
    >
      <ToastCapsule
        key={toast.id}
        toast={toast}
      />
    </Animated.View>
  );
}

function ToastCapsule({ toast }: { toast: ShownToast }) {
  const tokens = useThemeTokens();
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(0);
  const left = useSharedValue(1);

  useEffect(() => {
    shown.set(
      reduceMotion
        ? withTiming(1, { duration: 150 })
        : withSpring(1, springs.sheet),
    );
    left.set(withTiming(0, { duration: TOAST_MS, easing: Easing.linear }));
  }, [reduceMotion, shown, left]);

  const remaining = useAnimatedStyle(() => ({
    transform: [{ scaleX: left.get() }],
  }));

  const rise = useAnimatedStyle(() => ({
    opacity: Math.min(shown.get(), 1),
    transform: [
      { translateY: reduceMotion ? 0 : RISE * (1 - shown.get()) },
    ],
  }));

  return (
    <Animated.View
      exiting={FadeOut.duration(150)}
      accessibilityLiveRegion="polite"
      className={`min-h-14 flex-row items-center gap-2.5 rounded-full bg-primary py-1.5 pl-[18px] ${toast.undo ? 'pr-1.5' : 'pr-[18px]'}`}
      style={[SHADOW, rise]}
    >
      {/* Out of the accessibility tree: a screen reader has nothing to read, and its shrinking bounds keep UI Automator waiting for the screen to settle. */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        className="absolute inset-0 overflow-hidden rounded-full"
      >
        <Animated.View
          testID={tid('nav', 'toast', 'time-left')}
          className="absolute inset-x-0 bottom-0 h-[3px]"
          style={[
            { backgroundColor: tokens.onInkPositive, transformOrigin: 'left' },
            remaining,
          ]}
        />
      </View>
      <IconSymbol
        name={
          toast.icon ??
          (toast.tone === 'removed'
            ? 'trash-can-outline'
            : 'check-circle')
        }
        size={20}
        color={
          toast.icon
            ? tokens.primaryForeground
            : toast.tone === 'removed'
              ? tokens.onInkMeta
              : tokens.onInkPositive
        }
      />
      <Text
        className="min-w-0 flex-1 text-[14px] leading-[19px] text-primary-foreground"
        numberOfLines={2}
      >
        {toast.text}
      </Text>
      {toast.undo ? (
        <Press
          testID={tid('nav', 'toast', 'undo')}
          accessibilityLabel="Undo"
          onPress={undoToast}
          radius={{ rest: 22, pressed: 16 }}
          pressedClassName="bg-ink-2"
          className="h-11 flex-row items-center gap-1.5 bg-primary-pressed px-4"
        >
          <IconSymbol
            name="undo"
            size={18}
            color={tokens.onInkPositive}
          />
          <Text className="text-[14px] leading-[19px] font-display-bold text-on-ink-positive">
            Undo
          </Text>
        </Press>
      ) : null}
    </Animated.View>
  );
}
