import { z } from 'zod';

/**
 * A report a user sends from inside the app (#195): one of Moni chat's AI answers, or Report a
 * problem. Both land in the `reports` table, insert only; the limits match its checks.
 */
export const reportKindSchema = z.enum(['ai_answer', 'problem']);
export type ReportKind = z.infer<typeof reportKindSchema>;

/** What was wrong with an AI answer, when the user picks one. */
export const answerReportReasonSchema = z.enum(['wrong', 'harmful', 'other']);
export type AnswerReportReason = z.infer<typeof answerReportReasonSchema>;
export const ANSWER_REPORT_REASONS = answerReportReasonSchema.options;

/** What the app attaches by itself. Null where the platform can't say. */
export const reportContextSchema = z.object({
  platform: z.enum(['android', 'ios', 'web']),
  appVersion: z.string().max(40).nullable(),
  build: z.string().max(40).nullable(),
  osVersion: z.string().max(80).nullable(),
  device: z.string().max(300).nullable(),
  route: z.string().max(300),
  /** The last error Sentry sent from this app, when Sentry is on and one was sent. */
  sentryEventId: z.string().max(64).optional(),
});
export type ReportContext = z.infer<typeof reportContextSchema>;

export const PROBLEM_MAX_LENGTH = 2000;

export const newReportSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('problem'),
    message: z.string().trim().min(1).max(PROBLEM_MAX_LENGTH),
    context: reportContextSchema,
  }),
  z.object({
    kind: z.literal('ai_answer'),
    reason: answerReportReasonSchema.nullable(),
    answer: z.string().trim().min(1).max(8000),
    question: z.string().max(2000).nullable(),
    chatMessageId: z.string().max(100),
    context: reportContextSchema,
  }),
]);
export type NewReport = z.infer<typeof newReportSchema>;
