-- private.finish_onboarding_made_before (20261209120000_finish_pre_guide_onboarding.sql): an account
-- from before the guide with signed_up and no finished gets finished, which turns its guide off;
-- a finished account, an e2e onboarding user and an account made after the cut are left alone; a
-- second run changes nothing. Runs in one transaction that rolls back, so it is safe on the dev
-- project. How to run: supabase/README.md § Tests.

BEGIN;

INSERT INTO auth.users (id, email, aud, role) VALUES
  ('a0000000-0000-4000-8000-00000000b0b0', 'backfill-pre-guide@example.invalid', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-00000000b0b0', 'backfill-finished@example.invalid', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-00000000b0b0', 'e2e-onboard-web-1-slot9@example.invalid', 'authenticated', 'authenticated'),
  ('d0000000-0000-4000-8000-00000000b0b0', 'backfill-after@example.invalid', 'authenticated', 'authenticated');

UPDATE public.profiles SET
  created_at = '2026-12-07T10:00:00Z',
  onboarding = '{"signed_up": {"at": "2026-12-07T10:00:00+00:00", "platform": "web"}}'
WHERE id IN ('a0000000-0000-4000-8000-00000000b0b0', 'c0000000-0000-4000-8000-00000000b0b0');
UPDATE public.profiles SET
  created_at = '2026-12-07T10:00:00Z',
  onboarding = '{"signed_up": {"at": "2026-12-07T10:00:00+00:00", "platform": "android"}, "finished": {"at": "2026-12-08T10:00:00+00:00", "platform": "android"}}'
WHERE id = 'b0000000-0000-4000-8000-00000000b0b0';
UPDATE public.profiles SET
  created_at = '2026-12-09T13:00:00Z',
  onboarding = '{"signed_up": {"at": "2026-12-09T13:00:00+00:00", "platform": "android"}}'
WHERE id = 'd0000000-0000-4000-8000-00000000b0b0';

DO $$
DECLARE
  record jsonb;
BEGIN
  PERFORM private.finish_onboarding_made_before('2026-12-09T12:00:00Z');

  SELECT onboarding INTO record FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-00000000b0b0';
  IF record <> jsonb_build_object(
    'signed_up', '{"at": "2026-12-07T10:00:00+00:00", "platform": "web"}'::jsonb,
    'finished', jsonb_build_object('at', now(), 'platform', 'web')
  ) THEN
    RAISE EXCEPTION 'the pre-guide account was not finished: %', record;
  END IF;

  IF (SELECT onboarding FROM public.profiles WHERE id = 'b0000000-0000-4000-8000-00000000b0b0')
      <> '{"signed_up": {"at": "2026-12-07T10:00:00+00:00", "platform": "android"}, "finished": {"at": "2026-12-08T10:00:00+00:00", "platform": "android"}}'::jsonb
    OR (SELECT onboarding FROM public.profiles WHERE id = 'c0000000-0000-4000-8000-00000000b0b0')
      <> '{"signed_up": {"at": "2026-12-07T10:00:00+00:00", "platform": "web"}}'::jsonb
    OR (SELECT onboarding FROM public.profiles WHERE id = 'd0000000-0000-4000-8000-00000000b0b0')
      <> '{"signed_up": {"at": "2026-12-09T13:00:00+00:00", "platform": "android"}}'::jsonb THEN
    RAISE EXCEPTION 'the backfill touched an account it should leave';
  END IF;

  IF private.finish_onboarding_made_before('2026-12-09T12:00:00Z') <> 0 THEN
    RAISE EXCEPTION 'a second run changed a record';
  END IF;
END $$;

SELECT 'onboarding backfill: all checks passed' AS result;

ROLLBACK;
