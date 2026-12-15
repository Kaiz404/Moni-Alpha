# First run and empty screens

## Sub-features

Every screen's empty state (W2-Empty): Activity (the flat chart, No spending yet with Add a transaction; filters that match nothing named in words), Review (Nothing to review and where captures come from, until something was decided today), Budget (No budgets yet), Debts (No debts yet, no idle pane), Where you spend (No places yet), Merchant names, Moni chat's first open, and Ctrl K with no match. Home's first run says "Welcome to MoniCat" until the first transaction. An account made before onboarding sees no guide; the old `/welcome` lands on Home.

## How to get to it (user POV)

Sign in to an account with no wallets and no transactions.

## Driving it with Playwright

- `scripts/verify/states.mjs`'s `verifyFirstRun` (part `firstrun`) reseeds the web e2e user with `seed.mjs --user web --reset --profile empty`, and in `finally` reseeds `full`, so the drive's closing fingerprint still matches.
- The web e2e user is older than a day, so the server never records `signed_up` for it and the guide stays off.
- Pairs: Home's first run against W2-Empty's first band.

## Gotchas

- Another lane driving the web e2e user while this part runs sees an empty account for a few minutes.
