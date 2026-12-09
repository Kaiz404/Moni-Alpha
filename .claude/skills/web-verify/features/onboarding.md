# Onboarding

## Sub-features

The phone's guide on the real web app (#164): the Lemon bar (bottom right in landscape, above the tab bar on the phone layout) with Moni and one line, the ring on the control it names, Later on the first entry only (as on the phone, the wallet step has none), Next and Done on the tour stops (Ctrl Enter presses the bar's button), Get the app on the tour's intro in landscape (the Play listing as a QR), and two moments ("That's your first one", "You're all set"). Steps: a wallet, the first entry (Type it asks for its category while guided), the tour intro ("Bank alerts come from the phone app", or "Alerts are on" when the phone turned them on), Activity, Budget, Debts and Ask Moni. Home holds back its other cards while the guide is on, while a newcomer's first read is out, and until "You're all set" has played. The server decides where the guide starts from the profile row, so no load flashes the busy dashboard. Before the first wallet Home's zeros carry no currency mark; the first wallet starts in the browser's currency and sets the main one. New wallet opens over Home, without Finish while guided. Opening the ringed Ask Moni counts as Done. The record is the one the phone reads, so either app carries on where the other stopped.

## How to get to it (user POV)

Create an account and sign in within a day. An account older than onboarding never sees it.

## Driving it with Playwright

- `scripts/verify/onboarding.mjs` (part `onboarding`) makes `e2e-onboard-web-1@<the web user's domain>` (`e2e-onboard-web-1-slot<n>@` for web-verify slot n > 0, so parallel runs never delete each other's user) again with `seed.mjs --user web-onboard --reset --profile new` before each walk and signs in with the web user's password. It never touches the phone's `onboard` user.
- The bar is `.guide-bar` with `.guide-text`; the ringed control carries `data-glow` and `<html data-guide-glow>` names it. The guided category pick is `[data-guide-ring] > .add-pick`.
- The record is read back with `seed.mjs --user web-onboard --query onboarding`.
- The resume check marks steps as the phone does through the `record_onboarding_step` RPC with the user's own token.

## Gotchas

- Later lives in `localStorage` (`moni-guide-later.<user id>`) with the step it was put away at; the bar comes back once the step moves. `--profile new` makes a new id each time, so a reseed starts clean.
- Each walk checks the load for a flash by sampling `.home .slot-bars` (Spent by category, only on the unheld Home) every 30 ms for 2.5 s after the landing and after a reload.
- Every walk expects Home's zeros with no currency mark until the first wallet, New wallet starting in the browser's currency, and Home in it after the wallet and a reload. The 390 light walk runs in `en-GB` and `Europe/London` (£); the 1440 dark walk runs in `en-US` and `Asia/Kuala_Lumpur`, where the time zone wins (RM); the others in `en-MY` (RM).
- One more walk picks JPY for the first wallet and reads `profiles.preferences.currency` over REST with the user's token: it must be `JPY`, and Home must show ¥ before and after a reload.
