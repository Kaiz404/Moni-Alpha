'use client';

import { sendReport } from '@repo/data';
import { PROBLEM_MAX_LENGTH, type AnswerReportReason, type NewReport } from '@repo/types';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@ui-sdk/react/dialog';
import { Textarea } from '@ui-sdk/react/textarea';
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { showToast } from '@/components/shell/shell-store';
import { moniStore } from '@/lib/moni-store';
import { reportContext } from '@/lib/report-context';
import './report.css';

/** What a report is about: the app, or one of Moni chat's AI answers with the question it answered. */
export type ReportSubject =
  | { kind: 'problem' }
  | { kind: 'ai_answer'; answer: string; question: string | null; chatMessageId: string };

const REASONS: { id: AnswerReportReason; label: string }[] = [
  { id: 'wrong', label: "It's wrong" },
  { id: 'harmful', label: 'Harmful or offensive' },
  { id: 'other', label: 'Something else' },
];

/**
 * The phone's report sheet as a dialog: Report this answer (a reason to pick, or none) and Report a
 * problem (what went wrong). Send keeps it open until the row lands; offline it says so and keeps
 * what was typed. The toast says it went.
 */
export function ReportDialog({ subject, onClose }: { subject: ReportSubject; onClose: () => void }) {
  const route = usePathname();
  const [reason, setReason] = useState<AnswerReportReason | null>(null);
  const [words, setWords] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const ready = subject.kind === 'ai_answer' || words.trim().length > 0;

  async function send() {
    if (!ready || sending) return;
    setSending(true);
    setFailure(null);
    const context = reportContext(route);
    const report: NewReport = subject.kind === 'problem' ? { kind: 'problem', message: words, context } : { ...subject, reason, context };
    const result = await sendReport(moniStore().supabase, report);
    if (result.kind === 'sent') {
      onClose();
      showToast({ text: 'Report sent', tone: 'done' });
      return;
    }
    setSending(false);
    setFailure(result.kind === 'offline' ? "Couldn't reach Moni. Check your connection and try again." : "Couldn't send it. Try again.");
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogBackdrop className="scrim scrim-center" />
      <DialogContent className="dialog confirm-dialog report-dialog motion-pop" onKeyDown={(event) => event.stopPropagation()}>
        <DialogTitle className="dialog-title">{subject.kind === 'problem' ? 'Report a problem' : 'Report this answer'}</DialogTitle>
        <DialogDescription className="confirm-line">
          {subject.kind === 'problem' ? 'Your browser and the page you are on go with it.' : 'Sends this answer and your question to us.'}
        </DialogDescription>
        <form
          className="report-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          {subject.kind === 'ai_answer' ? (
            <ToggleGroup
              aria-label="What is wrong with it"
              className="report-reasons"
              value={reason ? [reason] : []}
              onValueChange={(next) => setReason((next[0] as AnswerReportReason | undefined) ?? null)}
            >
              {REASONS.map((option) => (
                <Toggle key={option.id} value={option.id} className="report-reason press">
                  {option.label}
                </Toggle>
              ))}
            </ToggleGroup>
          ) : (
            <label className="report-message">
              <span className="report-label">What went wrong</span>
              <Textarea autoFocus autoResize rows={4} maxLength={PROBLEM_MAX_LENGTH} value={words} onValueChange={setWords} />
            </label>
          )}
          {failure && (
            <p className="report-failure" role="alert">
              {failure}
            </p>
          )}
          <div className="confirm-actions">
            <DialogClose className="btn btn-sand press" disabled={sending}>
              Cancel
              <span className="kbd">Esc</span>
            </DialogClose>
            <button type="submit" className="btn btn-ink press" disabled={!ready || sending} aria-busy={sending}>
              {sending ? 'Sending' : 'Send'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
