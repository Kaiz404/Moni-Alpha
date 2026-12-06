import { openSheet, type ReportSubject } from '@/lib/sheet/sheet-store';
import { showToast } from '@/lib/toast/toast-store';

/** Opens the report sheet; once the report is sent, one toast says so. */
export async function openReport(subject: ReportSubject) {
  const sent = await openSheet({ kind: 'report', subject });
  if (sent) showToast({ text: 'Report sent' });
}
