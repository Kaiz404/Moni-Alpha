import { router, useLocalSearchParams } from 'expo-router';
import { useReducer, useRef, useState } from 'react';
import { ScrollView, type TextInputInstance } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { LoginError, LoginNotice } from '@/components/auth/login-notice';
import { PasswordField } from '@/components/auth/password-field';
import { Button } from '@/components/ui/button';
import { KeyboardRoom } from '@/components/ui/keyboard-room';
import { Page, PageActions } from '@/components/ui/page';
import { useAuth } from '@/lib/auth/auth-context';
import { checkDetails, loginReducer } from '@/lib/auth/login-mode';
import { tid } from '@/lib/test-ids';

/**
 * An email Moni has no account for (#262): a name and a new password. With a session the guide
 * starts on Home; without one the email needs confirming first, so sign in takes over.
 */
export default function NewAccountScreen() {
  const { signUp } = useAuth();
  const email = useLocalSearchParams<{ email: string }>().email ?? '';
  const [{ status }, dispatch] = useReducer(loginReducer, { mode: 'createAccount', status: { kind: 'idle' } });
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const passwordRef = useRef<TextInputInstance>(null);
  const busy = status.kind === 'busy';

  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    dispatch({ type: 'edited' });
  };

  const submit = async () => {
    const problem = checkDetails('createAccount', { name, email, password });
    if (problem) return dispatch({ type: 'rejected', status: problem });
    dispatch({ type: 'started', via: 'password' });
    const { error, session } = await signUp(email, password, name.trim());
    if (error) return dispatch({ type: 'authFailed', message: error.message, email });
    dispatch({ type: 'signedIn' });
    if (!session) router.replace({ pathname: '/(auth)/password', params: { email, confirm: '1' } });
  };

  return (
    <Page
      screen="auth"
      kind="pushed"
      title="Create your account"
      subtitle={email}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-6 pt-2"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LoginNotice status={status} />
        <AuthField
          testID={tid('auth', 'name')}
          label="Name"
          placeholder="How should Moni greet you?"
          value={name}
          onChangeText={edit(setName)}
          autoFocus
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />
        <PasswordField
          ref={passwordRef}
          creating
          value={password}
          onChangeText={edit(setPassword)}
          onSubmitEditing={() => void submit()}
          editable={!busy}
        />
        {status.kind === 'failed' ? <LoginError message={status.message} /> : null}
      </ScrollView>
      <PageActions>
        <Button
          testID={tid('auth', 'create-account')}
          className="flex-1"
          pinned
          label="Create account"
          loading={busy}
          loadingLabel="Creating account…"
          onPress={() => void submit()}
        />
      </PageActions>
      <KeyboardRoom screen="auth" />
    </Page>
  );
}
