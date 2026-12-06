-- Onboarding's step record (#206): each step the account reached, when it first got there and on
-- which app, kept on the profile. It is onboarding's resume point and the source of
-- supabase/queries/onboarding-funnel.sql. Shape: { "<step>": { "at", "platform", "outcome"? } }.
ALTER TABLE public.profiles ADD COLUMN onboarding jsonb NOT NULL DEFAULT '{}'::jsonb;

-- The only writer. A step is stored once and never changed, so a retry, a second device or a later
-- visit can't move it. `signed_up` counts only for an account made in the last day, stamped with the
-- account's creation time, so an account from before onboarding never enters the funnel; every other
-- step needs `signed_up` first. Returns the record as stored.
CREATE FUNCTION public.record_onboarding_step(step text, platform text, outcome text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  stored jsonb;
BEGIN
  -- The list is onboardingStepSchema in packages/types/src/onboarding.ts, in the same order.
  IF step IS NULL OR step NOT IN ('welcome', 'signed_up', 'wallet_made', 'first_entry', 'alerts', 'battery',
      'tour_activity', 'tour_budget', 'tour_debts', 'tour_ask_moni', 'paywall_seen', 'finished') THEN
    RAISE EXCEPTION 'unknown onboarding step: %', step USING ERRCODE = '22023';
  END IF;
  IF platform IS NULL OR platform NOT IN ('android', 'web') THEN
    RAISE EXCEPTION 'unknown platform: %', platform USING ERRCODE = '22023';
  END IF;
  IF step IN ('alerts', 'battery') AND (outcome IS NULL OR outcome NOT IN ('done', 'skipped')) THEN
    RAISE EXCEPTION '% needs an outcome, done or skipped', step USING ERRCODE = '22023';
  END IF;
  IF step NOT IN ('alerts', 'battery') AND outcome IS NOT NULL THEN
    RAISE EXCEPTION '% takes no outcome', step USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles p
  SET onboarding = p.onboarding || jsonb_build_object(step, jsonb_strip_nulls(jsonb_build_object(
    'at', CASE WHEN step = 'signed_up' THEN p.created_at ELSE now() END,
    'platform', platform,
    'outcome', outcome)))
  WHERE p.id = (SELECT auth.uid())
    AND NOT p.onboarding ? step
    AND CASE WHEN step = 'signed_up' THEN p.created_at > now() - interval '1 day'
             ELSE p.onboarding ? 'signed_up' END
  RETURNING p.onboarding INTO stored;

  IF stored IS NULL THEN
    SELECT p.onboarding INTO stored FROM public.profiles p WHERE p.id = (SELECT auth.uid());
  END IF;
  RETURN COALESCE(stored, '{}'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.record_onboarding_step(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_onboarding_step(text, text, text) TO authenticated;
