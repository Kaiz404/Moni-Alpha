import { router } from 'expo-router';
import { useReducer, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatRings } from '@/components/auth/cat-rings';
import { FieldButton } from '@/components/auth/field-button';
import { LoginNotice } from '@/components/auth/login-notice';
import { TermsLine } from '@/components/auth/terms-line';
import { Wordmark } from '@/components/brand/wordmark';
import { FieldStatusBar } from '@/components/ui/field-status-bar';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useAuth } from '@/lib/auth/auth-context';
import { isGoogleSignInConfigured } from '@/lib/auth/google-signin';
import { initialLoginState, loginReducer } from '@/lib/auth/login-mode';
import { useSplashGone } from '@/lib/splash';
import { tid } from '@/lib/test-ids';

/**
 * OB5-01, the one way in (#262): Moni on the Mint field, Continue with Google as the one pill and
 * Continue with email under it. Moni works out new or returning, and signing out comes back here.
 * Nothing is recorded, since there is no account yet.
 */
export default function WelcomeScreen() {
  const tokens = useThemeTokens();
  const insets = useSafeAreaInsets();
  const splashGone = useSplashGone();
  const [waitedForSplash] = useState(!splashGone);
  const { signInWithGoogle } = useAuth();
  const [{ status }, dispatch] = useReducer(loginReducer, initialLoginState);
  const google = Platform.OS !== 'web' && isGoogleSignInConfigured();
  const busy = status.kind === 'busy';
  const withEmail = () => router.push('/(auth)/email');

  const continueWithGoogle = async () => {
    dispatch({ type: 'started', via: 'google' });
    const { error } = await signInWithGoogle();
    // A pick signs in, and AuthGuard fades into Home or the guide.
    dispatch(error ? { type: 'googleFailed', message: error.message } : { type: 'signedIn' });
  };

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
      {/* On a cold start the splash's own cat fades out lower down, so this one comes after it. */}
      <View className="flex-1 items-center justify-center">
        {splashGone && (
          <Animated.View entering={waitedForSplash ? FadeIn.duration(300) : undefined}>
            <CatRings size={300} />
          </Animated.View>
        )}
      </View>
      <Animated.View entering={FadeInUp.delay(200).duration(360)}>
        <Text
          accessibilityRole="header"
          className="mb-8 text-center font-display-bold text-[44px] leading-[46px] tracking-[-1px] text-on-field"
        >
          See where you spend
        </Text>
      </Animated.View>
      <View className="gap-2">
        <LoginNotice status={status} />
        {google ? (
          <FieldButton
            testID={tid('welcome', 'google')}
            icon="google"
            label="Continue with Google"
            busy={busy}
            onPress={() => void continueWithGoogle()}
          />
        ) : (
          <FieldButton
            testID={tid('welcome', 'email')}
            icon="email-outline"
            label="Continue with email"
            onPress={withEmail}
          />
        )}
        {google ? (
          <Press
            testID={tid('welcome', 'email')}
            accessibilityLabel="Continue with email"
            className="h-12 items-center justify-center"
            pressedClassName="bg-transparent opacity-70"
            disabled={busy}
            onPress={withEmail}
          >
            <Text className="text-[15px] font-display-semibold text-on-field">Continue with email</Text>
          </Press>
        ) : null}
        <TermsLine screen="welcome" />
      </View>
    </View>
  );
}
