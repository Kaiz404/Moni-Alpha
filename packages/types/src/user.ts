import { z } from 'zod';

import { moniToneSchema } from './chat';

/** How often the evening reminder comes and the chain expects a visit (`docs/redesign/engagement.md`). */
export const habitRhythmSchema = z.enum(['daily', 'few_days', 'weekly']);
export type HabitRhythm = z.infer<typeof habitRhythmSchema>;

/** A wall-clock time, `HH:MM` in 24 hours. */
export const clockTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Days the summary was opened, newest kept; the chain reads them with the days the user logged or reviewed. */
export const HABIT_DAYS_KEPT = 62;

// User preferences schema
export const userPreferencesSchema = z.object({
  /** Main currency: the one totals and the Budget tab count in. */
  currency: z.string().length(3).default('MYR'),
  theme: z.enum(['light', 'dark', 'system']).default('system'),
  notifications_enabled: z.boolean().default(true),
  /** Primary wallet for AI fallback when inference cannot pick one. Synced via profiles. */
  default_wallet_id: z.string().uuid().nullable().optional(),
  /** IANA timezone used for budget month boundaries and debt due states. */
  finance_timezone: z.string().min(1).max(100).optional(),
  /** The month's total budget in the main currency, whole units; null falls back to the sum of category budgets. */
  monthly_budget: z.number().int().positive().nullable().optional(),
  /** The voice Moni chat answers in; absent, or a tone this build doesn't know, means friendly. */
  moni_tone: moniToneSchema.optional().catch(undefined),
  /** When the web's first-run set-up finished; absent on an account that never went through it. */
  setup_finished_at: z.string().datetime().optional().catch(undefined),
  /** Home's Get set up card was closed before every step was done. */
  setup_checklist_hidden: z.boolean().optional().catch(undefined),
  /** Profile's Sounds switch: the phone's chimes and pops. Absent means on. */
  sounds_on: z.boolean().optional().catch(undefined),
  /** The evening reminder's rhythm; absent means every day. */
  habit_rhythm: habitRhythmSchema.optional().catch(undefined),
  /** When the evening reminder comes; absent means 21:00. */
  habit_reminder_time: clockTimeSchema.optional().catch(undefined),
  /** `YYYY-MM-DD` days the user opened today's summary, at most `HABIT_DAYS_KEPT`. */
  habit_days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(HABIT_DAYS_KEPT).optional().catch(undefined),
  /** The last active day of the lapse whose fresh-start card on Home was closed, so it shows once. */
  habit_fresh_start_seen: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
});

// Profile schema
export const profileSchema = z.object({
  id: z.string().uuid(),
  displayName: z.string().min(1).max(100),
  avatarUrl: z.string().url().nullable(),
  preferences: userPreferencesSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

// Update profile schema
export const updateProfileSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  preferences: userPreferencesSchema.partial().optional(),
});

// Auth schemas
export const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
  displayName: z.string().min(1).max(100),
});

/** Sign-up asks for the month and year of birth, never the day: `YYYY-MM`. */
export const birthMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const MIN_SIGN_UP_AGE = 18;

/**
 * Without the day, someone counts as 18 from the first day of their 18th birthday's month.
 * `today` is read in local time, as the user sees the date.
 */
export function isOldEnoughToSignUp(birthMonth: BirthMonth, today: Date): boolean {
  const [year, month] = birthMonth.split('-').map(Number) as [number, number];
  const monthsOld = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month);
  return monthsOld >= MIN_SIGN_UP_AGE * 12;
}

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

// Type inference
export type UserPreferences = z.infer<typeof userPreferencesSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type UpdateProfile = z.infer<typeof updateProfileSchema>;
export type SignUp = z.infer<typeof signUpSchema>;
export type SignIn = z.infer<typeof signInSchema>;
export type BirthMonth = z.infer<typeof birthMonthSchema>;
