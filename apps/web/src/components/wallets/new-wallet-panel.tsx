'use client';

import { nextWalletOrder, planWalletCreate } from '@repo/core';
import { useState } from 'react';
import { SidePanel } from '@/components/ledger/side-panel';
import { useQueryParams, useStepBack } from '@/components/ledger/use-query-param';
import { commit, planContext } from '@/lib/ledger/commit';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import { useScreenKeys } from '@/lib/screen-keys';
import { newWalletDraft, WalletForm, walletToCreate, type WalletDraft } from './wallet-form';
import '@/components/ledger/ledger.css';
import '@/components/ledger/table-pane.css';
import './wallets.css';

/** New wallet in the side panel over the page that opened it (`?new=wallet`), Home's strip or All wallets. */
export function NewWalletPanel({ ledger, back }: { ledger: Ledger; back: string }) {
  const [params, setParams] = useQueryParams();
  const adding = params.get('new') === 'wallet';
  const close = useStepBack(adding, () => setParams({ new: null }));
  const [draft, setDraft] = useState<WalletDraft | null>(null);
  if (adding && !draft) setDraft(newWalletDraft(ledger.currency));
  if (!adding && draft) setDraft(null);

  const save = () => {
    if (!draft) return;
    const created = commit(
      planWalletCreate(walletToCreate(draft), planContext(ledger.userId), nextWalletOrder(ledger.projection)),
      `${draft.name.trim()} added`,
    );
    if (created) close();
  };

  useScreenKeys((key) => {
    if (key === 'Escape' && adding) {
      close();
      return true;
    }
    return false;
  });

  return (
    <SidePanel name="wallet" label="New wallet" back={back} open={adding} onClose={close}>
      {adding && draft && (
        <WalletForm editing={false} draft={draft} onDraft={setDraft} onSave={save} onClose={close} finishes={moniStore().isMigrated('wallet_finish')} />
      )}
    </SidePanel>
  );
}
