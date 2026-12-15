import type { Metadata } from 'next';
import Link from 'next/link';
import { DeleteAccountForm, FOR_GOOD, WhatIsDeleted } from '@/components/account/delete-account-form';
import { RequestLinkForm } from '@/components/account/request-link-form';
import { SiteFrame } from '@/components/account/site-frame';
import { StoreSync } from '@/components/store/store-sync';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Delete your MoniCat account | MoniCat',
  description: 'Delete your MoniCat account and everything MoniCat keeps for you, with or without the app.',
};

/**
 * The public deletion page the Play listing links to. Signed out, it lists what goes and emails a sign-in
 * link that comes back here; signed in, it adds the form Settings' Delete your account dialog holds, and
 * pulls the ledger so Export data has every row.
 */
export default async function DeleteAccountPage() {
  const { data } = await (await createClient()).auth.getClaims();
  const email = typeof data?.claims.email === 'string' ? data.claims.email : null;

  return (
    <SiteFrame>
      <span className="caps">Account</span>
      <h1 className="site-title">Delete your MoniCat account</h1>
      {data?.claims ? (
        <>
          <p className="site-lede">
            Signed in as <strong>{email ?? 'you'}</strong>. Type DELETE below and MoniCat deletes the account at once.
          </p>
          <StoreSync />
          <WhatIsDeleted />
          <p className="delete-line">{FOR_GOOD}</p>
          <DeleteAccountForm cancel={{ href: '/' }} userId={data.claims.sub} zone={null} />
        </>
      ) : (
        <>
          <p className="site-lede">
            For anyone who no longer has the app. Enter the email you sign in with. MoniCat sends a link; opening it shows
            what is deleted and asks you to type DELETE.
          </p>
          <RequestLinkForm />
          <p className="site-small">
            Have the app or the web app? Settings › Profile › Delete your account does it at once. Or{' '}
            <Link className="link" href={`/login?next=${encodeURIComponent('/delete-account')}`}>
              sign in
            </Link>{' '}
            and come back here.
          </p>
          <div className="site-rule" />
          <WhatIsDeleted />
          <p className="delete-line">
            To keep a copy first, sign in and use Export data on this page, or Profile › Export data on your phone.
          </p>
          <p className="delete-line">{FOR_GOOD}</p>
        </>
      )}
    </SiteFrame>
  );
}
