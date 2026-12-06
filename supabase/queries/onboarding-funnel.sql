-- Onboarding funnel (#206) from profiles.onboarding. The cohort is every account whose signed_up
-- falls in the range below, split by the app it signed up on, with an `all` row per step. For each
-- step: accounts that reached it, their share of the cohort, done and skipped for alerts and
-- battery, and the median time from signed_up. Edit the range, then run it as supabase/README.md
-- § Saved queries says. Read only.
WITH params AS (
  SELECT timestamptz '2026-12-01 00:00+08' AS since, timestamptz '2027-01-01 00:00+08' AS until
),
steps AS (
  -- onboardingStepSchema in packages/types/src/onboarding.ts, in order.
  SELECT step, ord FROM unnest(ARRAY['welcome', 'signed_up', 'wallet_made', 'first_entry', 'alerts', 'battery',
    'tour_activity', 'tour_budget', 'tour_debts', 'tour_ask_moni', 'paywall_seen', 'finished'])
    WITH ORDINALITY AS s(step, ord)
),
-- A user can write their own profiles.onboarding directly, so a malformed time is skipped instead of
-- failing the cast for everyone.
valid AS (
  SELECT p.onboarding, p.onboarding->'signed_up'->>'platform' AS platform,
         (p.onboarding->'signed_up'->>'at')::timestamptz AS signed_up_at
  FROM public.profiles p
  WHERE pg_input_is_valid(p.onboarding->'signed_up'->>'at', 'timestamptz')
),
cohort AS (
  SELECT v.* FROM valid v, params
  WHERE v.signed_up_at >= params.since AND v.signed_up_at < params.until
),
reached AS (
  SELECT c.platform, s.step, s.ord, c.onboarding->s.step->>'outcome' AS outcome,
         (c.onboarding->s.step->>'at')::timestamptz - c.signed_up_at AS after_sign_up
  FROM cohort c CROSS JOIN steps s
  WHERE c.onboarding ? s.step AND pg_input_is_valid(c.onboarding->s.step->>'at', 'timestamptz')
),
sizes AS (
  SELECT COALESCE(platform, 'all') AS platform, count(*) AS accounts
  FROM cohort GROUP BY GROUPING SETS ((platform), ())
),
counts AS (
  SELECT COALESCE(platform, 'all') AS platform, step,
         count(*) AS reached,
         count(*) FILTER (WHERE outcome = 'done') AS done,
         count(*) FILTER (WHERE outcome = 'skipped') AS skipped,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY after_sign_up) AS median_after_sign_up
  FROM reached GROUP BY GROUPING SETS ((platform, step), (step))
)
SELECT z.platform, s.step,
       COALESCE(c.reached, 0) AS reached,
       round(100.0 * COALESCE(c.reached, 0) / NULLIF(z.accounts, 0), 1) AS pct_of_cohort,
       CASE WHEN s.step IN ('alerts', 'battery') THEN COALESCE(c.done, 0) END AS done,
       CASE WHEN s.step IN ('alerts', 'battery') THEN COALESCE(c.skipped, 0) END AS skipped,
       date_trunc('second', c.median_after_sign_up) AS median_after_sign_up
FROM sizes z
CROSS JOIN steps s
LEFT JOIN counts c ON c.platform = z.platform AND c.step = s.step
ORDER BY z.platform = 'all', z.platform, s.ord;
