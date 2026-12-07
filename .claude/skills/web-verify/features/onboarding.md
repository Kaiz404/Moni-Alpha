# Onboarding

## Sub-features

The phone's guide on the real web app (#164): the Lemon bar (bottom right in landscape, above the tab bar on the phone layout) with Moni and one line, the ring on the control it names, Later on the set-up steps, Next and Done on the tour stops, and two moments ("That's your first one", "You're all set"). Steps: a wallet, the first entry (Type it asks for its category while guided), the tour intro ("Bank alerts come from the phone app", or "Alerts are on" when the phone turned them on), Activity, Budget, Debts and Ask Moni. Home holds back its other cards while the guide is on. The record is the one the phone reads, so either app carries on where the other stopped.

## How to get to it (user POV)

Create an account and sign in within a day. An account older than onboarding never sees it.

## Driving it with Playwright

- `scripts/verify/onboarding.mjs` (part `onboarding`) makes `e2e-onboard-web-1@<the web user's domain>` again with `seed.mjs --user web-onboard --reset --profile new` before each walk and signs in with the web user's password. It never touches the phone's `onboard` user.
- The bar is `.guide-bar` with `.guide-text`; the ringed control carries `data-glow` and `<html data-guide-glow>` names it. The guided category pick is `[data-guide-ring] > .add-pick`.
- The record is read back with `seed.mjs --user web-onboard --query onboarding`.
- The resume check marks steps as the phone does through the `record_onboarding_step` RPC with the user's own token.

## Gotchas

- Later lives in `sessionStorage`; clear it to bring the bar back in the same tab.
- A finished or pre-onboarding account is remembered as off in `localStorage` (`moni-guide-off.<user id>`), so a reseeded user with the same id would keep it; `--profile new` makes a new id each time.
