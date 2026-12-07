import { redirect } from 'next/navigation';

/** The old first-run wizard's address. Onboarding is now the guide on Home, so old links land there. */
export default function WelcomePage() {
  redirect('/home');
}
