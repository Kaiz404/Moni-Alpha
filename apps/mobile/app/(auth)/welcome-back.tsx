import { AuthDoor } from '@/components/auth/auth-door';

/** I have an account, from the welcome page: Create your account's twin, for signing in. */
export default function WelcomeBackScreen() {
  return <AuthDoor kind="signIn" />;
}
