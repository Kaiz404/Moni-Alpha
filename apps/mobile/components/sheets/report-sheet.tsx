import { sendReport } from '@repo/data';
import { PROBLEM_MAX_LENGTH, type AnswerReportReason, type NewReport } from '@repo/types';
import { usePathname } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Sheet, type SheetFrameProps } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { gatherReportContext } from '@/lib/reports/context';
import type { SheetRequestOf } from '@/lib/sheet/sheet-store';
import { supabase } from '@/lib/supabase/client';
import { tid } from '@/lib/test-ids';

const REASONS: { id: AnswerReportReason; label: string }[] = [
  { id: 'wrong', label: "It's wrong" },
  { id: 'harmful', label: 'Harmful or offensive' },
  { id: 'other', label: 'Something else' },
];

/**
 * Report this answer (a reason to pick, or none) and Report a problem (what went wrong). Send holds
 * the sheet open until the row lands; offline it says so and keeps what was typed for another try.
 */
export function ReportSheet({
  request,
  onSent,
  ...frame
}: SheetFrameProps & { request: SheetRequestOf<'report'>; onSent: () => void }) {
  const { subject } = request;
  const tokens = useThemeTokens();
  const route = usePathname();
  const [reason, setReason] = useState<AnswerReportReason | null>(null);
  const [words, setWords] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const ready = subject.kind === 'ai_answer' || words.trim().length > 0;

  const send = async () => {
    if (!ready || sending) return;
    setSending(true);
    setFailure(null);
    const context = await gatherReportContext(route);
    const report: NewReport =
      subject.kind === 'problem'
        ? { kind: 'problem', message: words, context }
        : { ...subject, reason, context };
    const result = await sendReport(supabase, report);
    if (result.kind === 'sent') {
      onSent();
      return;
    }
    setSending(false);
    setFailure(
      result.kind === 'offline'
        ? "Couldn't reach Moni. Check your connection and try again."
        : "Couldn't send it. Try again.",
    );
  };

  return (
    <Sheet
      {...frame}
      onDismiss={() => {
        if (!sending) frame.onDismiss();
      }}
      size="fit"
      title={subject.kind === 'problem' ? 'Report a problem' : 'Report this answer'}
      note={
        subject.kind === 'problem'
          ? 'Your app version and phone model go with it.'
          : 'Sends this answer and your question to us.'
      }
      actions={
        <>
          <Button
            testID={tid('sheet', 'report', 'cancel')}
            className="flex-1"
            pinned
            variant="secondary"
            label="Cancel"
            disabled={sending}
            onPress={frame.onDismiss}
          />
          <Button
            testID={tid('sheet', 'report', 'send')}
            className="flex-1"
            pinned
            label="Send"
            loadingLabel="Sending"
            loading={sending}
            disabled={!ready}
            onPress={() => void send()}
          />
        </>
      }
    >
      <View className="gap-3">
        {subject.kind === 'ai_answer' ? (
          <View
            className="flex-row flex-wrap gap-2"
            accessibilityRole="radiogroup"
          >
            {REASONS.map((option) => (
              <Chip
                key={option.id}
                testID={tid('sheet', 'report', 'reason', option.id)}
                label={option.label}
                selected={reason === option.id}
                onPress={() => setReason(reason === option.id ? null : option.id)}
              />
            ))}
          </View>
        ) : (
          <View className="gap-2">
            <Text className="text-[13px] leading-[18px] font-display-semibold text-ink-2">What went wrong</Text>
            <TextInput
              testID={tid('sheet', 'report', 'message')}
              accessibilityLabel="What went wrong"
              autoFocus
              multiline
              textAlignVertical="top"
              maxLength={PROBLEM_MAX_LENGTH}
              value={words}
              onChangeText={setWords}
              placeholderTextColor={tokens.muted}
              cursorColor={tokens.foreground}
              selectionColor={tokens.foreground}
              className="min-h-[112px] max-h-[200px] rounded-field border-[1.5px] border-hairline bg-card px-[18px] py-3.5 font-display text-[16px] leading-[22px] text-foreground"
            />
          </View>
        )}
        {failure ? (
          <Text
            variant="body"
            className="text-over"
            accessibilityLiveRegion="polite"
          >
            {failure}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}
