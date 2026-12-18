-- One request for every synced table's rows changed since a moment, for the store's catch-up after
-- its realtime feed reconnects: changes made while the feed was down never arrive on it.
-- Security invoker, so each table's RLS applies exactly as it does to a pull.
-- Each table answers at most 1000 rows, oldest change first; a table that fills that many is pulled in full instead.
-- tags and transaction_tags carry no updated_at, so they are left to the launch's full pull.

create or replace function public.sync_changes(since timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'wallets', (select coalesce(jsonb_agg(t), '[]') from (select * from public.wallets where updated_at > since order by updated_at limit 1000) t),
    'transactions', (select coalesce(jsonb_agg(t), '[]') from (select * from public.transactions where updated_at > since order by updated_at limit 1000) t),
    'categories', (select coalesce(jsonb_agg(t), '[]') from (select * from public.categories where updated_at > since order by updated_at limit 1000) t),
    'category_budgets', (select coalesce(jsonb_agg(t), '[]') from (select * from public.category_budgets where updated_at > since order by updated_at limit 1000) t),
    'debts', (select coalesce(jsonb_agg(t), '[]') from (select * from public.debts where updated_at > since order by updated_at limit 1000) t),
    'debt_activities', (select coalesce(jsonb_agg(t), '[]') from (select * from public.debt_activities where updated_at > since order by updated_at limit 1000) t),
    'proposed_transactions', (select coalesce(jsonb_agg(t), '[]') from (select * from public.proposed_transactions where updated_at > since order by updated_at limit 1000) t),
    'recurring_overrides', (select coalesce(jsonb_agg(t), '[]') from (select * from public.recurring_overrides where updated_at > since order by updated_at limit 1000) t),
    'auto_add_rules', (select coalesce(jsonb_agg(t), '[]') from (select * from public.auto_add_rules where updated_at > since order by updated_at limit 1000) t),
    'merchant_aliases', (select coalesce(jsonb_agg(t), '[]') from (select * from public.merchant_aliases where updated_at > since order by updated_at limit 1000) t),
    'user_category_prefs', (select coalesce(jsonb_agg(t), '[]') from (select * from public.user_category_prefs where updated_at > since order by updated_at limit 1000) t),
    'splits', (select coalesce(jsonb_agg(t), '[]') from (select * from public.splits where updated_at > since order by updated_at limit 1000) t)
  );
$$;

revoke execute on function public.sync_changes(timestamptz) from public, anon;
grant execute on function public.sync_changes(timestamptz) to authenticated;
