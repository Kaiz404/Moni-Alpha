-- Accounts made from 6 Dec 2026 got `signed_up` from the store before the guide existed, and never
-- `finished`, so the guide turned on for them mid-use. Stamp `finished` on every such account made
-- before this migration, the way record_onboarding_step stores a step ({ at, platform }, the
-- platform the account signed up on). The e2e onboarding users (e2e-onboard-*) are left as they are:
-- seed.mjs makes them again. Safe to run again: an account that has `finished` is never touched.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.finish_onboarding_made_before(made_before timestamptz)
RETURNS integer
LANGUAGE sql
SET search_path = ''
AS $$
  WITH finished AS (
    UPDATE public.profiles p
    SET onboarding = p.onboarding || jsonb_build_object('finished', jsonb_strip_nulls(jsonb_build_object(
      'at', now(),
      'platform', p.onboarding->'signed_up'->>'platform')))
    FROM auth.users u
    WHERE u.id = p.id
      AND p.onboarding ? 'signed_up'
      AND NOT p.onboarding ? 'finished'
      AND p.created_at < made_before
      AND coalesce(u.email, '') NOT LIKE 'e2e-onboard-%'
    RETURNING 1
  )
  SELECT count(*)::integer FROM finished;
$$;

REVOKE ALL ON FUNCTION private.finish_onboarding_made_before(timestamptz) FROM PUBLIC, anon, authenticated;

SELECT private.finish_onboarding_made_before(now());
