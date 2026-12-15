import { emailHasAccount } from '@repo/data';
import { BAD_EMAIL } from '@repo/core';
import { router } from 'expo-router';
import { useReducer, useState } from 'react';
import { ScrollView } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { LoginError, LoginNotice } from '@/components/auth/login-notice';
import { Button } from '@/components/ui/button';
import { KeyboardRoom } from '@/components/ui/keyboard-room';
import { Page, PageActions } from '@/components/ui/page';
import { loginReducer, checkDetails, initialLoginState } from '@/lib/auth/login-mode';
import { supabase } from '@/lib/supabase/client';
import { tid } from '@/lib/test-ids';

/**
 * Continue with email (#262): the address first. Moni checks whether it has an account and opens
 * the password page for one it has, or a new account's page for one it doesn't.
 */
export default function EmailScreen() {
  const [{ status }, dispatch] = useReducer(loginReducer, { ...initialLoginState, mode: 'email' });
  const [email, setEmail] = useState('');
  const busy = status.kind === 'busy';

  const next = async () => {
    const problem = checkDetails('email', { name: '', email, password: '' });
    if (problem) return dispatch({ type: 'rejected', status: problem });
    dispatch({ type: 'started', via: 'password' });
    const address = email.trim();
    try {
      const known = await emailHasAccount(supabase, address);
      dispatch({ type: 'signedIn' });
      router.push({ pathname: known ? '/(auth)/password' : '/(auth)/new-account', params: { email: address } });
    } catch (error) {
      dispatch({ type: 'authFailed', message: error instanceof Error ? error.message : String(error), email: address });
    }
  };

  return (
    <Page
      screen="auth"
      kind="pushed"
      title="Continue with email"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-6 pt-2"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LoginNotice status={status} />
        <AuthField
          testID={tid('auth', 'email')}
          label="Email"
          error={status.kind === 'badEmail' ? BAD_EMAIL : undefined}
          icon="email-outline"
          placeholder="you@example.com"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            dispatch({ type: 'edited' });
          }}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => void next()}
          editable={!busy}
        />
        {status.kind === 'failed' ? <LoginError message={status.message} /> : null}
      </ScrollView>
      <PageActions>
        <Button
          testID={tid('auth', 'continue')}
          className="flex-1"
          pinned
          label="Continue"
          loading={busy}
          loadingLabel="Checking…"
          onPress={() => void next()}
        />
      </PageActions>
      <KeyboardRoom screen="auth" />
    </Page>
  );
}
