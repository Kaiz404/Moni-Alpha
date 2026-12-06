-- record_onboarding_step (#206, 20261206130000_onboarding_steps.sql): a step is kept as first
-- recorded, a step after sign-up needs signed_up, an account older than a day never enters, and
-- each user writes only their own record. Runs in one transaction that rolls back, so it is safe on
-- the dev project. How to run: supabase/README.md § Tests.

BEGIN;

INSERT INTO auth.users (id, email, aud, role) VALUES
  ('a0000000-0000-4000-8000-00000000a0b0', 'onboarding-new@example.invalid', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-00000000a0b0', 'onboarding-old@example.invalid', 'authenticated', 'authenticated');
UPDATE public.profiles SET created_at = now() - interval '2 days'
WHERE id = 'b0000000-0000-4000-8000-00000000a0b0';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-00000000a0b0","role":"authenticated"}';

DO $$
DECLARE
  created timestamptz := (SELECT created_at FROM public.profiles WHERE id = auth.uid());
  got jsonb;
BEGIN
  got := public.record_onboarding_step('wallet_made', 'android');
  IF got <> '{}'::jsonb THEN RAISE EXCEPTION 'a step before signed_up was kept: %', got; END IF;

  PERFORM public.record_onboarding_step('signed_up', 'android');
  PERFORM public.record_onboarding_step('signed_up', 'web');
  PERFORM public.record_onboarding_step('wallet_made', 'android');
  PERFORM public.record_onboarding_step('alerts', 'android', 'skipped');
  got := public.record_onboarding_step('alerts', 'web', 'done');

  IF got <> jsonb_build_object(
    'signed_up', jsonb_build_object('at', created, 'platform', 'android'),
    'wallet_made', jsonb_build_object('at', now(), 'platform', 'android'),
    'alerts', jsonb_build_object('at', now(), 'platform', 'android', 'outcome', 'skipped')
  ) THEN
    RAISE EXCEPTION 'the record is not the first of each step: %', got;
  END IF;
END $$;

DO $$
DECLARE
  call text;
BEGIN
  FOREACH call IN ARRAY ARRAY[
    $q$SELECT public.record_onboarding_step('tour_home', 'android')$q$,
    $q$SELECT public.record_onboarding_step('finished', 'ios')$q$,
    $q$SELECT public.record_onboarding_step('battery', 'android')$q$,
    $q$SELECT public.record_onboarding_step('battery', 'android', 'maybe')$q$,
    $q$SELECT public.record_onboarding_step('finished', 'android', 'done')$q$
  ] LOOP
    BEGIN
      EXECUTE call;
      RAISE EXCEPTION 'not refused: %', call;
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
  END LOOP;
END $$;

-- An account from before onboarding: signed_up is ignored, so nothing after it counts either.
SET LOCAL request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-00000000a0b0","role":"authenticated"}';

DO $$
DECLARE
  got jsonb;
BEGIN
  PERFORM public.record_onboarding_step('signed_up', 'web');
  got := public.record_onboarding_step('first_entry', 'web');
  IF got <> '{}'::jsonb THEN RAISE EXCEPTION 'an old account entered onboarding: %', got; END IF;
END $$;

RESET ROLE;

DO $$
BEGIN
  IF (SELECT onboarding FROM public.profiles WHERE id = 'b0000000-0000-4000-8000-00000000a0b0') <> '{}'::jsonb
    OR (SELECT count(*) FROM jsonb_object_keys(
      (SELECT onboarding FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-00000000a0b0'))) <> 3 THEN
    RAISE EXCEPTION 'a call wrote into the wrong profile';
  END IF;
END $$;

SELECT 'onboarding steps: all checks passed' AS result;

ROLLBACK;
