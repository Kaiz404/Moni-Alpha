-- 30 checks per caller in 10 minutes tripped on callers that share an address: parallel
-- web-verify runs on one machine, and people behind one carrier NAT. 120 still stops a sweep
-- of an email list while letting a shared address through.
CREATE OR REPLACE FUNCTION public.email_has_account(email text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  headers json := current_setting('request.headers', true)::json;
  caller_key text := md5(coalesce(
    nullif(trim(headers ->> 'cf-connecting-ip'), ''),
    nullif(trim(regexp_replace(headers ->> 'x-forwarded-for', '^.*,', '')), ''),
    ''
  ));
BEGIN
  DELETE FROM public.email_checks WHERE at < now() - interval '10 minutes';
  IF (SELECT count(*) FROM public.email_checks c WHERE c.caller = caller_key) >= 120 THEN
    RAISE EXCEPTION 'Too many email checks. Try again in a few minutes.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.email_checks (caller) VALUES (caller_key);
  RETURN EXISTS (
    SELECT 1 FROM auth.users u
    WHERE lower(u.email) = lower(trim(email_has_account.email)) AND u.deleted_at IS NULL
  );
END;
$$;
