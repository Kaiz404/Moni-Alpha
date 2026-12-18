-- sync_changes (20261218120000_sync_changes.sql): a user gets only their own rows changed after
-- `since`, each table holds at most 1000, and the tag tables are left out. Rolls back.

BEGIN;

INSERT INTO auth.users (id, email, aud, role) VALUES
  ('a0000000-0000-4000-8000-0000000c4a46', 'sync-a@example.invalid', 'authenticated', 'authenticated'),
  ('b0000000-0000-4000-8000-0000000c4a46', 'sync-b@example.invalid', 'authenticated', 'authenticated');

INSERT INTO public.merchant_aliases (user_id, raw_key, display_name, updated_at) VALUES
  ('a0000000-0000-4000-8000-0000000c4a46', 'old', 'Old', now() - interval '2 hours'),
  ('a0000000-0000-4000-8000-0000000c4a46', 'new', 'New', now()),
  ('b0000000-0000-4000-8000-0000000c4a46', 'theirs', 'Theirs', now());

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-0000000c4a46","role":"authenticated"}';

DO $$
DECLARE
  got jsonb := public.sync_changes(now() - interval '1 hour');
BEGIN
  IF (SELECT array_agg(r->>'raw_key') FROM jsonb_array_elements(got->'merchant_aliases') r) <> ARRAY['new'] THEN
    RAISE EXCEPTION 'merchant_aliases should hold only the caller''s row changed in the window: %', got->'merchant_aliases';
  END IF;
  IF got ? 'tags' OR got ? 'transaction_tags' THEN RAISE EXCEPTION 'the tag tables carry no updated_at and must be left out'; END IF;
  IF jsonb_typeof(got->'wallets') <> 'array' OR jsonb_array_length(got->'wallets') <> 0 THEN
    RAISE EXCEPTION 'a table with no change should answer an empty array: %', got->'wallets';
  END IF;
END $$;

RESET ROLE;
INSERT INTO public.merchant_aliases (user_id, raw_key, display_name)
SELECT 'a0000000-0000-4000-8000-0000000c4a46', 'bulk ' || translate(n::text, '0123456789', 'abcdefghij'), 'Bulk' FROM generate_series(1, 1001) n;
SET LOCAL ROLE authenticated;

DO $$
BEGIN
  IF jsonb_array_length(public.sync_changes(now() - interval '1 hour')->'merchant_aliases') <> 1000 THEN
    RAISE EXCEPTION 'a table should answer at most 1000 rows';
  END IF;
END $$;

SET LOCAL ROLE anon;
DO $$
BEGIN
  PERFORM public.sync_changes(now());
  RAISE EXCEPTION 'anon could call sync_changes';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

SELECT 'sync changes: all checks passed';

ROLLBACK;
