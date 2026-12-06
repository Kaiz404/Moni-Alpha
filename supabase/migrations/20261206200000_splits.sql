-- Bill splitting (#207). A split shares one or more bills the user paid among people. `definition`
-- holds what the user decided (`splitDefinitionSchema` in @repo/types); `planSplit` in @repo/core
-- turns it into amounts. Each source bill keeps its full `amount`, which its wallet paid, and gets
-- `my_share`, which spending counts. Everyone else gets a record-only debt linked by `split_id`.
--
-- `split_id` is a logical ID like the debt tables' references: Legend-State may upload a bill's
-- patch before its split row. `enforce_owned_references` still refuses another user's split.

CREATE TABLE IF NOT EXISTS public.splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  currency TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  definition JSONB NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_splits_user ON public.splits(user_id) WHERE deleted = false;

DROP TRIGGER IF EXISTS update_splits_updated_at ON public.splits;
CREATE TRIGGER update_splits_updated_at BEFORE UPDATE ON public.splits
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.splits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own splits" ON public.splits;
CREATE POLICY "Users can manage own splits" ON public.splits FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'splits'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.splits;
  END IF;
END;
$$;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS split_id UUID,
  ADD COLUMN IF NOT EXISTS my_share NUMERIC(12, 2);

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_split_shape;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_split_shape CHECK (
  (split_id IS NULL) = (my_share IS NULL) AND (my_share IS NULL OR my_share >= 0)
);
CREATE INDEX IF NOT EXISTS idx_transactions_split ON public.transactions(split_id) WHERE split_id IS NOT NULL;

ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS split_id UUID;
CREATE INDEX IF NOT EXISTS idx_debts_split ON public.debts(split_id) WHERE split_id IS NOT NULL;

DROP TRIGGER IF EXISTS enforce_owned_references ON public.transactions;
CREATE TRIGGER enforce_owned_references
  BEFORE INSERT OR UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_owned_references(
    'wallet_id', 'wallets',
    'transfer_to_wallet_id', 'wallets',
    'category_id', 'categories',
    'linked_transaction_id', 'transactions',
    'debt_activity_id', 'debt_activities',
    'split_id', 'splits'
  );

DROP TRIGGER IF EXISTS enforce_owned_references ON public.debts;
CREATE TRIGGER enforce_owned_references
  BEFORE INSERT OR UPDATE ON public.debts
  FOR EACH ROW EXECUTE FUNCTION public.enforce_owned_references(
    'split_id', 'splits'
  );
