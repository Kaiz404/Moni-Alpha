# Auth

## Sub-features

One way in (#262): the door ("Welcome to MoniCat") with Continue with Google as the main button, Continue with email as plain text under it, and the terms line under both. Continue with email asks for the address; Moni checks it (`emailHasAccount`, the `email_has_account` RPC) and goes to Welcome back (password, Forgot password) or Create your account (name, new password; no birth month, #190). No Sign in / Create account switch. Forgot password (`/login/forgot`); Check your email (`/login/verify?email=`); Set a new password (`/login/reset`, where the reset link lands). `/login?email=` opens on the email step with the address filled. The QR panel sits on the right of every step from 1024 wide.

## How to get to it (user POV)

Open any private path signed out, or `/login`, then Continue with email.

## Driving it with Playwright

- `scripts/verify/sign-in.mjs`: `openEmailStep`, `continueWithEmail`, `signInWithEmail`. Every UI sign-in goes through them.
- Fields by label: `getByLabel('Email')`, `getByLabel('Password', { exact: true })`, `getByLabel('Name')`. Buttons by name: `Continue`, `Sign in`, `Create account` (each ends in its Enter key hint, so match `/^Sign in/`), and `Back`.
- Wrong password: the text "That email and password don't match. Check both and try again."
- A fresh random address reaches Create your account; its submit stays disabled until name and an 8-character password are in.
- Continue with Google: answer `**/auth/v1/authorize**` with a 204 (the redirect is cancelled and the page stays) and the button keeps its label, gains `data-opening` (pressed in, dimmed) and shows no spinner.

## Gotchas

- The drive never submits Create account or Forgot password: both send email (to the local stack's Mailpit by default, real email under `MONI_SUPABASE=hosted`).
- The email check allows 30 per caller address in 10 minutes ("Too many email checks. Try again in a few minutes."); parallel slots share it.
- Google sign-in can't be driven headless; check its redirect URL by hand (docs/SETUP.md, Google Sign-In, Web).
- Signed in, `/`, `/login` and `/login/forgot` redirect to `next` or `/home`.
