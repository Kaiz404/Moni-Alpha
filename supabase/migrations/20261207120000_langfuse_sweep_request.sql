-- Calls the langfuse-sweep Edge Function, which deletes production AI traces older than 25 days.
-- The function's URL and shared secret live in Vault as langfuse_sweep_url and langfuse_sweep_secret
-- (supabase/README.md § Edge Functions). Run by hand with `select private.request_langfuse_sweep();`;
-- the answer lands in net._http_response. The daily schedule is the next migration.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.request_langfuse_sweep()
returns bigint
language sql
security definer
set search_path = ''
as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'langfuse_sweep_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'langfuse_sweep_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
$$;

revoke all on function private.request_langfuse_sweep() from public, anon, authenticated;
