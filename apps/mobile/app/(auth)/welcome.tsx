import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Mascot } from '@/components/brand/mascot';
import { Wordmark } from '@/components/brand/wordmark';
import { Button } from '@/components/ui/button';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import { withAlpha } from '@/lib/theme/glyph-on';

/** The rings behind Moni, outermost first, as OB5-01 draws them on the field. */
const RINGS = [300, 236, 176, 120];

/**
 * OB5-01, the first thing a signed-out phone shows: Moni on the Mint field and one line. Get
 * started opens account creation; I have an account opens sign in. Nothing is recorded here, since
 * there is no account yet.
 */
export default function WelcomeScreen() {
  const tokens = useThemeTokens();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 bg-field-bottom px-5"
      style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }}
    >
      <View className="items-center">
        <Wordmark
          size={34}
          color={tokens.onField}
        />
      </View>
      <View className="flex-1 items-center justify-center">
        {RINGS.map((size, index) => (
          <View
            key={size}
            className="absolute rounded-full"
            style={{
              width: size,
              height: size,
              backgroundColor: withAlpha(tokens.onField, index === 0 ? 0.08 : 0.06),
            }}
          />
        ))}
        <Mascot
          alive
          interactive
          mood="happy"
          size={96}
        />
      </View>
      <Animated.View entering={FadeInUp.delay(200).duration(360)}>
        <Text
          accessibilityRole="header"
          className="mb-10 text-center font-display-bold text-[44px] leading-[46px] tracking-[-1px] text-on-field"
        >
          See where you spend
        </Text>
      </Animated.View>
      <View className="gap-2">
        <Button
          testID={tid('welcome', 'get-started')}
          label="Get started"
          onPress={() => router.push({ pathname: '/(auth)/login', params: { mode: 'createAccount' } })}
        />
        <Press
          testID={tid('welcome', 'sign-in')}
          accessibilityLabel="I have an account"
          className="h-11 items-center justify-center"
          pressedClassName="bg-transparent opacity-70"
          onPress={() => router.push({ pathname: '/(auth)/login', params: { mode: 'signIn' } })}
        >
          <Text className="text-[15px] font-display-semibold text-on-field">I have an account</Text>
        </Press>
      </View>
    </View>
  );
}
