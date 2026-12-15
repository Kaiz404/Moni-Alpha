-- One way in (#262): Continue with email asks for the address first, and Moni answers whether it
-- has an account, so the next page asks for the password or for a name and a new password. The
-- answer is one boolean. The owner accepted that it shows whether an address has a Moni account,
-- as Notion and Slack do; the per-caller limit below keeps that from being swept in bulk.

-- Recent checks per caller: an md5 of the first X-Forwarded-For address, so no address is kept.
-- RLS on with no policy and no grant: only the function below reads or writes it.
CREATE TABLE public.email_checks (
  caller text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_checks_caller ON public.email_checks (caller, at);
ALTER TABLE public.email_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_checks FROM anon, authenticated;

CREATE FUNCTION public.email_has_account(email text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_key text := md5(coalesce(
    split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1),
    ''
  ));
BEGIN
  DELETE FROM public.email_checks WHERE at < now() - interval '10 minutes';
  IF (SELECT count(*) FROM public.email_checks c WHERE c.caller = caller_key) >= 30 THEN
    RAISE EXCEPTION 'Too many email checks. Try again in a few minutes.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.email_checks (caller) VALUES (caller_key);
  RETURN EXISTS (
    SELECT 1 FROM auth.users u
    WHERE lower(u.email) = lower(trim(email_has_account.email)) AND u.deleted_at IS NULL
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.email_has_account(text) FROM public;
GRANT EXECUTE ON FUNCTION public.email_has_account(text) TO anon, authenticated;
