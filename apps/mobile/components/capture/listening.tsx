import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Page } from '@/components/ui/page';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useMainCurrency } from '@/lib/finance/main-currency';
import { sampleSpoken } from '@/lib/finance/samples';
import { tid } from '@/lib/test-ids';

import { VoiceWave } from './reading-motion';

function elapsed(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The red dot that says the mic is on, fading in and out beside the timer. */
function RecordingDot() {
  const reduceMotion = useReducedMotion();
  const fade = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    fade.set(
      withRepeat(
        withSequence(
          withTiming(0.3, { duration: 600, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      ),
    );
  }, [fade, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: fade.get() }));
  return (
    <Animated.View
      className="h-2.5 w-2.5 rounded-full bg-coral"
      style={style}
    />
  );
}

/**
 * V2A-CaptureSay: the timer, the live transcript, Done speaking and Type it
 * instead, plus Start over (owner's direction, 18 Nov 2026) for a misspoken
 * sentence: it clears the words and listens again.
 */
export function Listening({
  seconds,
  transcript,
  level,
  onDone,
  onStartOver,
  live,
  hint = true,
}: {
  /** False until the microphone is on: the timer and Listening wait, keeping their places. */
  live: boolean;
  /** Off after the first-time page, which already showed how to say it. */
  hint?: boolean;
  seconds: number;
  transcript: string;
  /** Mic loudness from 0 to 1. */
  level: SharedValue<number>;
  onDone: () => void;
  onStartOver: () => void;
}) {
  return (
    <Page
      screen="capture"
      kind="task"
      title=""
    >
      <View className="flex-1 items-center justify-center gap-5 px-5 pb-6">
        {live ? (
          <Animated.View
            entering={FadeIn.duration(160)}
            className="h-8 flex-row items-center gap-2 rounded-full bg-sand px-3.5"
          >
            <RecordingDot />
            <Text
              testID={tid('capture', 'timer')}
              variant="body"
              className="font-display-semibold text-foreground"
              style={{ fontVariant: ['tabular-nums'] }}
              accessibilityLabel={`Recording for ${seconds} seconds`}
            >
              {elapsed(seconds)}
            </Text>
          </Animated.View>
        ) : (
          <View className="h-8" />
        )}
        <View className="items-center gap-4">
          <Mascot
            mood="listening"
            size={72}
          />
          <VoiceWave level={level} />
        </View>
        <Text
          testID={tid('capture', 'transcript')}
          accessibilityLiveRegion="polite"
          className="min-h-16 max-w-[320px] text-center text-[26px] leading-[32px] font-display-semibold tracking-[-0.52px] text-foreground"
          numberOfLines={3}
        >
          {transcript || (live ? 'Listening…' : '')}
        </Text>
        {hint ? (
          <Text className="text-center text-[14px] leading-[20px] text-ink-2">
            Say the shop, the amount and how you paid.
          </Text>
        ) : null}
        <Button
          testID={tid('capture', 'start-over')}
          variant="secondary"
          compact
          icon="refresh"
          label="Start over"
          disabled={!transcript}
          onPress={onStartOver}
        />
      </View>
      <View className="gap-1 px-5 pb-3">
        <Button
          testID={tid('capture', 'done-speaking')}
          pinned
          icon="stop"
          label="Done speaking"
          onPress={onDone}
        />
        <Button
          testID={tid('capture', 'type-instead')}
          variant="tertiary"
          label="Type it instead"
          onPress={() => router.replace('/transaction/new')}
        />
      </View>
    </Page>
  );
}

/**
 * OB5-08: a new user's first Say it shows one line to copy before the mic starts, so Android's
 * record-audio prompt follows their own tap. The line has no currency mark because Moni reads the
 * amount in the main one, so its price is one that fits that currency (5, or 500 in yen).
 */
export function SayFirstTime({ onStart }: { onStart: () => void }) {
  const currency = useMainCurrency();
  const tokens = useThemeTokens();
  return (
    <Page
      screen="capture"
      kind="task"
      title="Say it"
    >
      <View className="flex-1 items-center justify-center gap-7 px-7 pb-10">
        <View className="h-64 w-64 items-center justify-center rounded-full bg-lilac/40">
          <View className="h-48 w-48 items-center justify-center rounded-full bg-lilac/60">
            <View className="h-36 w-36 items-center justify-center rounded-full bg-lilac">
              <IconSymbol
                name="microphone"
                size={44}
                color={tokens.foreground}
              />
            </View>
          </View>
        </View>
        <View className="items-center gap-2.5">
          <Text
            variant="screenTitle"
            className="text-center text-foreground"
          >
            {`“${sampleSpoken(currency)}”`}
          </Text>
          <Text
            variant="body"
            className="text-center text-ink-2"
          >
            Say it like this
          </Text>
        </View>
      </View>
      <View className="px-5 pb-3">
        <Button
          testID={tid('capture', 'start-speaking')}
          pinned
          label="Start speaking"
          onPress={onStart}
        />
      </View>
    </Page>
  );
}

/** V2A-CaptureSayDenied: the microphone is off for Moni. */
export function SayDenied({ onTurnOn }: { onTurnOn: () => void }) {
  const tokens = useThemeTokens();
  return (
    <Page
      screen="capture"
      kind="task"
      title=""
    >
      <View className="flex-1 items-center justify-center gap-3 px-7 pb-10">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-sand">
          <IconSymbol
            name="microphone-off"
            size={38}
            color={tokens.foreground}
          />
        </View>
        <Text
          variant="sectionTitle"
          className="text-center text-foreground"
        >
          {"Moni can't hear you yet"}
        </Text>
        <Text
          variant="body"
          className="text-center text-ink-2"
        >
          {
            "Turn on microphone access to say a transaction. Speech becomes text on this phone, and the recording isn't kept."
          }
        </Text>
      </View>
      <View className="gap-2.5 px-5 pb-3">
        <Button
          testID={tid('capture', 'turn-on-mic')}
          pinned
          icon="microphone"
          label="Turn on microphone"
          onPress={onTurnOn}
        />
        <Button
          testID={tid('capture', 'denied', 'type-it')}
          pinned
          variant="secondary"
          icon="dialpad"
          label="Type it instead"
          onPress={() => router.replace('/transaction/new')}
        />
      </View>
    </Page>
  );
}
