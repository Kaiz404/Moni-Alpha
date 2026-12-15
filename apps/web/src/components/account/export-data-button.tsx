'use client';

import { useValue } from '@legendapp/state/react';
import { backupTables, buildMoniExport, createCalendar, exportFileName } from '@repo/core';
import { readStoreSnapshot, storeHasPulled } from '@repo/data';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import { downloadCsv } from '@/lib/download';
import { moniStore } from '@/lib/moni-store';

/**
 * Export data (issue #70): the phone's MoniCat export of everything the store holds for the user, as one
 * CSV that Import data restores. It waits for the store's first pull, or the file would miss rows.
 */
export function ExportDataButton({
  userId,
  zone,
  className = 'btn btn-out press',
  label = 'Export data',
}: {
  userId: string;
  zone: string | null;
  className?: string;
  label?: string;
}) {
  const ready = useValue(() => storeHasPulled(moniStore()));
  const [failed, setFailed] = useState(false);

  const save = () => {
    try {
      const now = new Date();
      const calendar = createCalendar(zone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'));
      const tables = backupTables(readStoreSnapshot(moniStore()), userId);
      downloadCsv(exportFileName(now, calendar), buildMoniExport(tables, userId, now, calendar));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <button type="button" className={className} disabled={!ready} aria-busy={!ready} onClick={save} title={failed ? "Couldn't make the CSV. Try again." : undefined}>
      <Icon name="download" size={18} />
      {ready ? (failed ? 'Try again' : label) : 'Loading your data'}
    </button>
  );
}
