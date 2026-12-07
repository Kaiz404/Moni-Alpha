import { router } from 'expo-router';
import { useReducer } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatRings } from '@/components/auth/cat-rings';
import { LoginNotice } from '@/components/auth/login-notice';
import { TermsLine } from '@/components/auth/terms-line';
import { Button } from '@/components/ui/button';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/lib/auth/auth-context';
import { isGoogleSignInConfigured } from '@/lib/auth/google-signin';
import { initialLoginState, loginReducer } from '@/lib/auth/login-mode';
import { tid } from '@/lib/test-ids';

/**
 * OB5-02, after Get started: Moni on the Mint field, then a cream sheet with the two ways in.
 * Google runs the same sign-in as the sign-in page; email opens that page's sign-up form alone.
 */
export default function CreateAccountScreen() {
  const { signInWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const [{ status }, dispatch] = useReducer(loginReducer, {
    ...initialLoginState,
    mode: 'createAccount',
  });
  const google = Platform.OS !== 'web' && isGoogleSignInConfigured();
  const busy = status.kind === 'busy';

  const continueWithGoogle = async () => {
    dispatch({ type: 'started', via: 'google' });
    const { error } = await signInWithGoogle();
    if (error) {
      dispatch({ type: 'googleFailed', message: error.message });
      return;
    }
    // AuthGuard opens the app.
    dispatch({ type: 'signedIn' });
  };

  return (
    <View className="flex-1 bg-field-bottom">
      <View
        className="flex-[4] px-5"
        style={{ paddingTop: insets.top + 8 }}
      >
        <HeaderIconButton
          testID={tid('create-account', 'back')}
          icon="chevron-left"
          glyphSize={22}
          accessibilityLabel="Back"
          onPress={() => router.back()}
          onField
        />
        <View className="flex-1 items-center justify-center pb-6">
          <CatRings size={200} />
        </View>
      </View>
      <View
        className="flex-[5] gap-3 rounded-t-sheet bg-canvas px-5 pt-7"
        style={{ paddingBottom: insets.bottom + 20 }}
      >
        <Text
          variant="screenTitle"
          accessibilityRole="header"
          className="mb-3 text-foreground"
        >
          Create your account
        </Text>
        <LoginNotice status={status} />
        {google ? (
          <Button
            testID={tid('create-account', 'google')}
            icon="google"
            label="Continue with Google"
            loading={busy}
            loadingLabel="Opening Google…"
            onPress={() => void continueWithGoogle()}
          />
        ) : null}
        <Button
          testID={tid('create-account', 'email')}
          variant="secondary"
          icon="email-outline"
          label="Continue with email"
          disabled={busy}
          onPress={() => router.push({ pathname: '/(auth)/login', params: { mode: 'email' } })}
        />
        <View className="flex-1" />
        <TermsLine
          screen="create-account"
          lead="By continuing"
        />
      </View>
    </View>
  );
}
