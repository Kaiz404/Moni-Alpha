-- Moni's AI is part of having an account (#263): continuing at sign-in is the agreement, with no
-- per-feature ask and no off switch. `ai_consents` stays as the history of what each user chose
-- before; no row is changed or removed, and the table still takes inserts from older builds.

-- The token hook no longer adds `ai_consent`. The Go backend before #263 refuses only a `false`
-- claim, so a token without one passes there and on the backend after #263, which reads no claim.
-- The hook stays enabled on the project, so the function must keep existing: dropping it would fail
-- every sign-in and refresh until the hook is turned off in the dashboard.
CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT event;
$$;

DROP POLICY IF EXISTS "Auth reads consent for the token claim" ON public.ai_consents;
REVOKE SELECT ON public.ai_consents FROM supabase_auth_admin;

-- Builds before #263 read this view to decide whether to show their opt-in page and whether to
-- send anything to AI. It now answers every scope as granted for the signed-in user, so those builds
-- skip the page and send, including for accounts that tapped Not now and for accounts made after
-- this migration. Same columns, names and types as before, so CREATE OR REPLACE keeps its grants.
CREATE OR REPLACE VIEW public.ai_consent_current WITH (security_invoker = true) AS
SELECT
  (SELECT auth.uid()) AS user_id,
  scope.use,
  true AS granted,
  '2026-12-15'::text AS notice_version,
  '2026-12-15T00:00:00Z'::timestamptz AS created_at
FROM (VALUES ('all'::text), ('alerts'), ('add'), ('receipts'), ('chat')) AS scope(use)
WHERE (SELECT auth.uid()) IS NOT NULL;
