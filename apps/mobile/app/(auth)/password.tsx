import { useLocalSearchParams } from 'expo-router';
import { useReducer, useState } from 'react';
import { Linking, ScrollView } from 'react-native';

import { LoginError, LoginNotice } from '@/components/auth/login-notice';
import { PasswordField } from '@/components/auth/password-field';
import { Button } from '@/components/ui/button';
import { KeyboardRoom } from '@/components/ui/keyboard-room';
import { Page, PageActions } from '@/components/ui/page';
import { WEB_URL } from '@/constants/links';
import { useAuth } from '@/lib/auth/auth-context';
import { checkDetails, loginReducer, type LoginStatus } from '@/lib/auth/login-mode';
import { tid } from '@/lib/test-ids';

const WRONG_DETAILS = "That email and password don't match. Check both and try again.";

/**
 * An email Moni has an account for (#262): its password, and Forgot password, which opens the web's
 * reset page. A new account that still needs its email confirmed lands here too (`confirm=1`).
 */
export default function PasswordScreen() {
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ email: string; confirm?: string }>();
  const email = params.email ?? '';
  const first: LoginStatus = params.confirm ? { kind: 'confirmEmail', email } : { kind: 'idle' };
  const [{ status }, dispatch] = useReducer(loginReducer, { mode: 'signIn', status: first });
  const [password, setPassword] = useState('');
  const busy = status.kind === 'busy';

  const submit = async () => {
    const problem = checkDetails('signIn', { name: '', email, password });
    if (problem) return dispatch({ type: 'rejected', status: problem });
    dispatch({ type: 'started', via: 'password' });
    const { error } = await signIn(email, password);
    // Signed in, AuthGuard fades into Home.
    dispatch(error ? { type: 'authFailed', message: error.message, email } : { type: 'signedIn' });
  };

  return (
    <Page
      screen="auth"
      kind="pushed"
      title="Welcome back"
      subtitle={email}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-6 pt-2"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LoginNotice status={status} />
        <PasswordField
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            dispatch({ type: 'edited' });
          }}
          onSubmitEditing={() => void submit()}
          invalid={status.kind === 'wrongDetails'}
          editable={!busy}
          autoFocus
        />
        {status.kind === 'wrongDetails' || status.kind === 'failed' ? (
          <LoginError message={status.kind === 'failed' ? status.message : WRONG_DETAILS} />
        ) : null}
        <Button
          testID={tid('auth', 'forgot-password')}
          variant="tertiary"
          className="self-start"
          label="Forgot password?"
          onPress={() => void Linking.openURL(`${WEB_URL}/login/forgot?email=${encodeURIComponent(email)}`)}
        />
      </ScrollView>
      <PageActions>
        <Button
          testID={tid('auth', 'sign-in')}
          className="flex-1"
          pinned
          label="Sign in"
          loading={busy}
          loadingLabel="Signing in…"
          onPress={() => void submit()}
        />
      </PageActions>
      <KeyboardRoom screen="auth" />
    </Page>
  );
}
