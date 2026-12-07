import { usePathname } from 'expo-router';
import { View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Mascot } from '@/components/brand/mascot';
import {
  TAB_BAR_REACH,
  tabBarBottom,
} from '@/components/nav/plus-button';
import { useKeyboardUp } from '@/components/nav/tab-bar';
import { useTabBarTakeover } from '@/components/nav/tab-bar-takeover';
import {
  actOnGuide,
  useGuideBar,
  type GuideBarState,
} from '@/components/onboarding/use-guide';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import type { GuideScreen } from '@/lib/onboarding/guide-bar';
import { tid } from '@/lib/test-ids';

const TAB_SCREENS: Record<string, GuideScreen> = {
  '/': 'home',
  '/activity': 'activity',
  '/budget': 'budget',
  '/debts': 'debts',
};

/**
 * The Lemon guide bar (OB5): Moni, the step in a few words, and Next or Done when the step is a
 * look rather than a tap. Later sits in the bar too, quieter, so it never floats over the page.
 */
export function GuideBar({ state }: { state: GuideBarState }) {
  const { spec, step } = state;
  const button = spec.button;
  return (
    <Animated.View
      key={step}
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOut.duration(120)}
      testID={tid('guide', 'bar', step)}
      className="min-h-[68px] flex-row items-center gap-3 rounded-card bg-block-lemon py-2.5 pl-3 pr-2.5"
      style={{ boxShadow: '0 12px 32px rgba(23,24,26,0.16)' }}
    >
      <Mascot
        decorative
        mood="happy"
        size={44}
      />
      <Animated.View
        key={spec.text}
        entering={FadeIn.duration(180)}
        className="flex-1"
      >
        <Text
          variant="cardTitle"
          className="text-on-pastel"
          numberOfLines={2}
          accessibilityLiveRegion="polite"
        >
          {spec.text}
        </Text>
      </Animated.View>
      {button ? (
        <Press
          testID={tid('guide', button.label)}
          accessibilityLabel={button.label}
          radius={{ rest: 22, pressed: 14 }}
          className={`h-11 justify-center px-5 ${button.action.kind === 'later' ? 'bg-on-pastel/10' : 'bg-primary'}`}
          onPress={() => actOnGuide(button.action)}
        >
          <Text
            className={`text-[15px] font-display-semibold ${button.action.kind === 'later' ? 'text-on-pastel' : 'text-primary-foreground'}`}
          >
            {button.label}
          </Text>
        </Press>
      ) : null}
    </Animated.View>
  );
}

/**
 * The guide bar over a tab root, just above the tab bar. It steps aside while the keyboard is up
 * and while a tab has taken the tab bar over, as Activity's selection does.
 */
export function TabGuideBar() {
  const insets = useSafeAreaInsets();
  const screen = TAB_SCREENS[usePathname()];
  const state = useGuideBar(screen ?? 'wallet');
  const takeover = useTabBarTakeover();
  const keyboardUp = useKeyboardUp();
  if (!screen || !state || takeover || keyboardUp) return null;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-3"
      style={{
        bottom: tabBarBottom(insets.bottom) + TAB_BAR_REACH + 8,
      }}
    >
      <GuideBar state={state} />
    </View>
  );
}
