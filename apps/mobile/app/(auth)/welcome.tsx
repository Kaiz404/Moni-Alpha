import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatRings } from '@/components/auth/cat-rings';
import { FieldButton } from '@/components/auth/field-button';
import { Wordmark } from '@/components/brand/wordmark';
import { FieldStatusBar } from '@/components/ui/field-status-bar';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';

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
      <FieldStatusBar />
      <View className="items-center">
        <Wordmark
          size={34}
          color={tokens.onField}
          dotColor={tokens.mintKey}
        />
      </View>
      <View className="flex-1 items-center justify-center">
        <CatRings size={300} />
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
        <FieldButton
          testID={tid('welcome', 'get-started')}
          label="Get started"
          onPress={() => router.push('/(auth)/create-account')}
        />
        <Press
          testID={tid('welcome', 'sign-in')}
          accessibilityLabel="I have an account"
          className="h-11 items-center justify-center"
          pressedClassName="bg-transparent opacity-70"
          onPress={() => router.push('/(auth)/welcome-back')}
        >
          <Text className="text-[15px] font-display-semibold text-on-field">I have an account</Text>
        </Press>
      </View>
    </View>
  );
}
