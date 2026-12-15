// The one way in (#262): Continue with email, the address, then the password once Moni finds the account.
export async function openEmailStep(page, base) {
  await page.goto(`${base}/login`);
  await page.getByRole('button', { name: 'Continue with email', exact: true }).click();
}

export async function continueWithEmail(page, email) {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /^Continue/ }).click();
}

export async function signInWithEmail(page, base, email, password) {
  await openEmailStep(page, base);
  await continueWithEmail(page, email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: /^Sign in/ }).click();
}
