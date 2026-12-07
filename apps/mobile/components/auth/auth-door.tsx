import { router } from 'expo-router';
import { useReducer } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatRings } from '@/components/auth/cat-rings';
import { LoginNotice } from '@/components/auth/login-notice';
import { TermsLine } from '@/components/auth/terms-line';
import { Button } from '@/components/ui/button';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { FieldStatusBar } from '@/components/ui/field-status-bar';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/lib/auth/auth-context';
import { isGoogleSignInConfigured } from '@/lib/auth/google-signin';
import { initialLoginState, loginReducer } from '@/lib/auth/login-mode';
import { tid } from '@/lib/test-ids';

const DOORS = {
  createAccount: {
    screen: 'create-account',
    title: 'Create your account',
    emailMode: 'email',
    swap: { label: 'Have an account? Sign in', href: '/(auth)/welcome-back' },
  },
  signIn: {
    screen: 'welcome-back',
    title: 'Welcome back',
    emailMode: 'emailSignIn',
    swap: { label: 'New to Moni? Create an account', href: '/(auth)/create-account' },
  },
} as const;

export type AuthDoorKind = keyof typeof DOORS;

/**
 * OB5-02's way in from the welcome page: Moni on the Mint field, then a cream sheet with Google and
 * email. Google runs the same sign-in either way; email opens the sign-in page's form for this door
 * alone.
 */
export function AuthDoor({ kind }: { kind: AuthDoorKind }) {
  const door = DOORS[kind];
  const { signInWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const [{ status }, dispatch] = useReducer(loginReducer, { ...initialLoginState, mode: kind });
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
      <FieldStatusBar />
      <View
        className="flex-[4] px-5"
        style={{ paddingTop: insets.top + 8 }}
      >
        <HeaderIconButton
          testID={tid(door.screen, 'back')}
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
          {door.title}
        </Text>
        <LoginNotice status={status} />
        {google ? (
          <Button
            testID={tid(door.screen, 'google')}
            icon="google"
            label="Continue with Google"
            loading={busy}
            loadingLabel="Opening Google…"
            onPress={() => void continueWithGoogle()}
          />
        ) : null}
        <Button
          testID={tid(door.screen, 'email')}
          variant="secondary"
          icon="email-outline"
          label="Continue with email"
          disabled={busy}
          onPress={() => router.push({ pathname: '/(auth)/login', params: { mode: door.emailMode } })}
        />
        {door.swap ? (
          <Button
            testID={tid(door.screen, 'swap')}
            variant="tertiary"
            className="self-center"
            label={door.swap.label}
            disabled={busy}
            onPress={() => router.replace(door.swap.href)}
          />
        ) : null}
        <View className="flex-1" />
        <TermsLine
          screen={door.screen}
          lead="By continuing"
        />
      </View>
    </View>
  );
}
