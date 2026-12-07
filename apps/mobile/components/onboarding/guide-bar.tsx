import type { GuideScreen } from '@repo/core';
import { router, usePathname } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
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
  useTourStopOnItsTab,
  type GuideBarState,
} from '@/components/onboarding/use-guide';
import { useCaughtMoment } from '@/components/onboarding/use-caught-moment';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { celebrate } from '@/lib/haptics';
import {
  endGuideMoment,
  holdsUntilTouch,
  MOMENT_MS,
  momentText,
  useGuideMoment,
  watchGuideMoments,
  type GuideMoment,
} from '@/lib/onboarding/guide-moment';
import { refreshInstalledApps } from '@/lib/notifications/installed-apps';
import { playCue } from '@/lib/sounds';
import { tid, type TestId } from '@/lib/test-ids';

const TAB_SCREENS: Record<string, GuideScreen> = {
  '/': 'home',
  '/activity': 'activity',
  '/budget': 'budget',
  '/debts': 'debts',
};

function BarButton({
  label,
  quiet,
  onPress,
  testID,
}: {
  label: string;
  quiet: boolean;
  onPress: () => void;
  testID: TestId;
}) {
  return (
    <Press
      testID={testID}
      accessibilityLabel={label}
      radius={{ rest: 22, pressed: 14 }}
      className={`h-11 justify-center px-5 ${quiet ? 'bg-on-guide/10' : 'bg-on-guide'}`}
      onPress={onPress}
    >
      <Text
        className={`text-[15px] font-display-semibold ${quiet ? 'text-on-guide' : 'text-on-moni-card'}`}
      >
        {label}
      </Text>
    </Press>
  );
}

/** The Lemon bar both the guide's steps and its moments sit in: Moni, a few words, one button. */
function Bar({
  id,
  testID,
  text,
  celebrating,
  button,
}: {
  id: string;
  testID: TestId;
  text: string;
  celebrating: boolean;
  button: ReactNode;
}) {
  return (
    <Animated.View
      key={id}
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOut.duration(120)}
      testID={testID}
      className="min-h-[68px] flex-row items-center gap-3 rounded-card bg-guide py-2.5 pl-3 pr-2.5"
      style={{ boxShadow: '0 12px 32px rgba(23,24,26,0.16)' }}
    >
      <Mascot
        decorative
        variant="dark"
        mood={celebrating ? 'celebrate' : 'happy'}
        act={celebrating ? 'toss' : undefined}
        size={44}
      />
      <Animated.View
        key={text}
        entering={FadeIn.duration(180)}
        className="flex-1"
      >
        <Text
          variant="cardTitle"
          className="text-on-guide"
          numberOfLines={2}
          accessibilityLiveRegion="polite"
        >
          {text}
        </Text>
      </Animated.View>
      {button}
    </Animated.View>
  );
}

/**
 * The Lemon guide bar (OB5): Moni, the step in a few words, and Next or Done when the step is a
 * look rather than a tap. Later sits in the bar too, quieter, so it never floats over the page.
 */
export function GuideBar({ state }: { state: GuideBarState }) {
  const { spec, step } = state;
  const button = spec.button;
  return (
    <Bar
      id={step}
      testID={tid('guide', 'bar', step)}
      text={spec.text}
      celebrating={false}
      button={
        button ? (
          <BarButton
            testID={tid('guide', button.label)}
            label={button.label}
            quiet={button.action.kind === 'later'}
            onPress={() => actOnGuide(button.action)}
          />
        ) : null
      }
    />
  );
}

/** A moment takes the bar with a celebrating cat, until a touch or, at the finish, a few seconds. */
function MomentBar({ moment }: { moment: GuideMoment }) {
  useEffect(() => {
    celebrate();
    playCue('chime');
    if (holdsUntilTouch(moment)) return;
    const timer = setTimeout(() => endGuideMoment(moment.id), MOMENT_MS);
    return () => clearTimeout(timer);
    // The moment's id names it; its kind and words never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment.id]);
  const open = moment.kind === 'caught' ? moment.open : null;
  return (
    <Bar
      id={`moment-${moment.id}`}
      testID={tid('guide', 'moment', moment.kind)}
      text={momentText(moment)}
      celebrating
      button={
        open ? (
          <BarButton
            testID={tid('guide', 'moment', 'see-it')}
            label="See it"
            quiet={false}
            onPress={() => {
              endGuideMoment(moment.id);
              if (open.kind === 'transaction')
                router.push({ pathname: '/transaction/[id]', params: { id: open.id } });
              else router.push({ pathname: '/review', params: { id: open.id } });
            }}
          />
        ) : null
      }
    />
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
  const moment = useGuideMoment();
  useEffect(watchGuideMoments, []);
  useCaughtMoment();
  useTourStopOnItsTab(screen);
  const step = state?.step;
  useEffect(() => {
    // The app picker on the alerts step lists the phone's apps; start that before it opens.
    if (step === 'alerts') void refreshInstalledApps();
  }, [step]);
  if (!screen || takeover || keyboardUp || !(moment || state)) return null;
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-3"
      style={{
        bottom: tabBarBottom(insets.bottom) + TAB_BAR_REACH + 8,
      }}
    >
      {moment ? <MomentBar moment={moment} /> : <GuideBar state={state!} />}
    </View>
  );
}
