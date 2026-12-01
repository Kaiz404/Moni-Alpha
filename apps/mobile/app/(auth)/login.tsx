import { router, useLocalSearchParams } from 'expo-router';
import { useReducer, useRef, useState } from 'react';
import { Linking, ScrollView, TextInput, View } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import {
  BirthMonthField,
  birthMonthOf,
  type BirthPick,
} from '@/components/auth/birth-month-field';
import { Lockup } from '@/components/brand/lockup';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import {
  LoginError,
  LoginNotice,
} from '@/components/auth/login-notice';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Page } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/links';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useAuth } from '@/lib/auth/auth-context';
import {
  checkDetails,
  initialLoginState,
  loginReducer,
  UNDER_AGE,
  type LoginMode,
  type LoginState,
} from '@/lib/auth/login-mode';
import { tid } from '@/lib/test-ids';

const MODES = [
  { value: 'signIn', label: 'Sign in' },
  { value: 'createAccount', label: 'Create account' },
] as const satisfies readonly { value: LoginMode; label: string }[];

/** The birth month page sends an under-18 Google sign-up back here, its account already deleted. */
const REFUSED_FOR_AGE: LoginState = {
  mode: 'createAccount',
  status: { kind: 'failed', message: UNDER_AGE },
};

const WRONG_DETAILS =
  "That email and password don't match. Check both and try again.";

/** V2H-Login: sign in and account creation on one page, switched by the mode toggle. */
export default function LoginScreen() {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const tokens = useThemeTokens();
  const { refused } = useLocalSearchParams<{ refused?: string }>();
  const [{ mode, status }, dispatch] = useReducer(
    loginReducer,
    refused === 'age' ? REFUSED_FOR_AGE : initialLoginState,
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [birth, setBirth] = useState<BirthPick>({
    month: null,
    year: null,
  });
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const creating = mode === 'createAccount';
  const busy = status.kind === 'busy';
  const wrong = status.kind === 'wrongDetails';

  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    dispatch({ type: 'edited' });
  };

  const submit = async () => {
    const birthMonth = birthMonthOf(birth);
    const problem = checkDetails(
      mode,
      { name, email, password, birthMonth },
      new Date(),
    );
    if (problem) {
      dispatch({ type: 'rejected', status: problem });
      return;
    }
    dispatch({ type: 'started', via: 'password' });
    const address = email.trim();
    if (creating && birthMonth) {
      const { error, session } = await signUp(
        address,
        password,
        name.trim(),
        birthMonth,
      );
      if (error) {
        dispatch({
          type: 'passwordFailed',
          message: error.message,
          email: address,
        });
      } else if (!session) {
        setPassword('');
        dispatch({
          type: 'accountNeedsConfirmation',
          email: address,
        });
      } else {
        dispatch({ type: 'signedIn' });
        router.replace('/(tabs)');
      }
      return;
    }
    const { error } = await signIn(address, password);
    if (error) {
      dispatch({
        type: 'passwordFailed',
        message: error.message,
        email: address,
      });
      return;
    }
    dispatch({ type: 'signedIn' });
    router.replace('/(tabs)');
  };

  const continueWithGoogle = async () => {
    dispatch({ type: 'started', via: 'google' });
    const { error } = await signInWithGoogle();
    if (error) {
      dispatch({ type: 'googleFailed', message: error.message });
      return;
    }
    // AuthGuard opens the app, or the birth month page for a new Google account.
    dispatch({ type: 'signedIn' });
  };

  return (
    <Page
      screen="auth"
      kind="bare"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-6 px-5 pb-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-3">
          <Lockup
            kind="horizontal"
            size={44}
          />
          <Text
            variant="body"
            className="text-ink-2"
          >
            {"Know what's safe to spend."}
          </Text>
        </View>

        <View className="mt-3">
          <Segmented
            screen="auth"
            name="mode"
            accessibilityLabel="Sign in or create an account"
            options={MODES}
            value={mode}
            disabled={busy}
            onChange={(next) =>
              dispatch({ type: 'setMode', mode: next })
            }
          />
        </View>

        <Text
          variant="screenTitle"
          className="text-foreground"
        >
          {creating ? 'Create your Moni account' : 'Welcome back'}
        </Text>

        <LoginNotice status={status} />

        <View className="gap-4">
          {creating ? (
            <AuthField
              testID={tid('auth', 'name')}
              label="Name"
              placeholder="How should Moni greet you?"
              value={name}
              onChangeText={edit(setName)}
              autoCapitalize="words"
              autoComplete="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              editable={!busy}
            />
          ) : null}
          <AuthField
            ref={emailRef}
            testID={tid('auth', 'email')}
            label="Email"
            icon="email-outline"
            placeholder="you@example.com"
            value={email}
            onChangeText={edit(setEmail)}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            editable={!busy}
          />
          <AuthField
            ref={passwordRef}
            testID={tid('auth', 'password')}
            label="Password"
            icon="lock-outline"
            placeholder={
              creating ? 'Choose a password' : 'Your password'
            }
            hint={creating ? 'At least 8 characters' : undefined}
            invalid={wrong}
            value={password}
            onChangeText={edit(setPassword)}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={creating ? 'password-new' : 'password'}
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            editable={!busy}
            trailing={
              <Press
                testID={tid('auth', 'password', 'reveal')}
                onPress={() => setShowPassword((shown) => !shown)}
                accessibilityLabel={
                  showPassword ? 'Hide password' : 'Show password'
                }
                className="h-11 w-11 items-center justify-center rounded-full"
              >
                <IconSymbol
                  name={
                    showPassword ? 'eye-off-outline' : 'eye-outline'
                  }
                  size={20}
                  color={tokens.ink2}
                />
              </Press>
            }
          />
          {creating ? (
            <BirthMonthField
              value={birth}
              onChange={edit(setBirth)}
              thisYear={new Date().getFullYear()}
              disabled={busy}
            />
          ) : null}
          {wrong || status.kind === 'failed' ? (
            <View className="-mt-2">
              <LoginError
                message={
                  status.kind === 'failed'
                    ? status.message
                    : WRONG_DETAILS
                }
              />
            </View>
          ) : null}
          <Button
            testID={tid(
              'auth',
              creating ? 'create-account' : 'sign-in',
            )}
            className="mt-2"
            label={creating ? 'Create account' : 'Sign in'}
            loading={busy && status.via === 'password'}
            loadingLabel={
              creating ? 'Creating account…' : 'Signing in…'
            }
            disabled={busy && status.via === 'google'}
            onPress={() => void submit()}
          />
          {creating ? (
            <Text className="text-center text-[13px] leading-[18px] text-ink-2">
              By creating an account, you agree to Moni&apos;s{' '}
              <Text
                testID={tid('auth', 'terms')}
                accessibilityRole="link"
                className="text-foreground underline"
                onPress={() => void Linking.openURL(TERMS_URL)}
              >
                Terms
              </Text>{' '}
              and{' '}
              <Text
                testID={tid('auth', 'privacy-policy')}
                accessibilityRole="link"
                className="text-foreground underline"
                onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
              >
                Privacy policy
              </Text>
              .
            </Text>
          ) : null}
        </View>

        <GoogleSignInButton
          busy={busy && status.via === 'google'}
          disabled={busy && status.via === 'password'}
          onPress={() => void continueWithGoogle()}
        />

        <Button
          testID={tid('auth', 'swap-mode')}
          variant="tertiary"
          className="self-center"
          label={
            creating
              ? 'Already have an account? Sign in'
              : 'New to Moni? Create an account'
          }
          onPress={() =>
            !busy &&
            dispatch({
              type: 'setMode',
              mode: creating ? 'signIn' : 'createAccount',
            })
          }
        />
      </ScrollView>
    </Page>
  );
}
