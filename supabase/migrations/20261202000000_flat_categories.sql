-- One flat set of about 20 categories, with each user's own order and hidden flags (#170).
--
-- 1. Seven presets join: Groceries, Bills & Utilities, Fuel, Personal care, Family, Fitness and
--    Coffee & Snacks, in the chart set's colours (docs/redesign/tokens.md) and six new icons.
-- 2. The Malaysian presets go. Rows filed under the system Tolls and Transit move to Transportation,
--    Takaful to Healthcare and PTPTN to Education: transactions, captures, budgets, bills and
--    auto-add rules. A user's own category of one of those names is never touched. Tolls and Transit
--    then retire as TNG Reloads, PTPTN and Takaful did (20261116000000): is_active = false. TNG Reloads
--    moves nowhere (owner, 2 Dec 2026): its rows keep it and each user refiles their own.
-- 3. user_category_prefs holds each user's order and hidden flags, since presets are shared rows.
--
-- Every step finds its rows by name and state, so a second run changes nothing. Each UPDATE bumps
-- updated_at through its table's trigger, so phones pull the change.

ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_icon_catalog_check;
ALTER TABLE public.categories
  ADD CONSTRAINT categories_icon_catalog_check CHECK (icon = ANY (ARRAY[
    'home-variant', 'silverware-fork-knife', 'coffee', 'shopping', 'tshirt-crew',
    'car', 'train', 'airplane', 'briefcase', 'school', 'book-open-page-variant',
    'heart-pulse', 'pill', 'movie-open', 'gamepad-variant-outline', 'music',
    'cellphone', 'wifi', 'gift-outline', 'hand-coin', 'credit-card-outline',
    'package-variant', 'cash', 'laptop', 'chart-line', 'cash-plus',
    'shield-check', 'boom-gate', 'wallet-plus',
    'cart', 'lightning-bolt', 'gas-station', 'spa', 'account-group', 'dumbbell'
  ]));

ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_color_catalog_check;
ALTER TABLE public.categories
  ADD CONSTRAINT categories_color_catalog_check CHECK (
    (user_id IS NULL AND color = ANY (ARRAY[
      '#FB7F77', '#69DBD5', '#7CBDF8', '#FBA75E', '#EFAE6F', '#F1966D',
      '#BED473', '#9BC870', '#8CA5CB', '#95ADCD', '#FC7C91', '#FBB96C',
      '#78D7B2', '#7CD76C', '#68CBFB', '#75A0FB', '#E77BE7', '#FADC35',
      '#6FD08C', '#F7CF3A', '#A98CF5', '#FF9F66', '#FF7F70', '#62A8EE', '#4CC8BA', '#EE8DB8'
    ])) OR
    (user_id IS NOT NULL AND color = ANY (ARRAY[
      '#FC7F78', '#FBAF51', '#FADC35', '#ADE451', '#7CD76C', '#57D8C1',
      '#68CBFB', '#75A0FB', '#9A76F8', '#E77BE7', '#FC7AAF', '#F8907B',
      '#DAB471', '#BDD170', '#B7C9C0', '#9AAECA'
    ]))
  );

INSERT INTO public.categories (user_id, name, icon, color, type, display_order)
SELECT NULL, preset.name, preset.icon, preset.color, 'expense', 0
FROM (VALUES
  ('Groceries', 'cart', '#6FD08C'),
  ('Coffee & Snacks', 'coffee', '#FF7F70'),
  ('Fuel', 'gas-station', '#62A8EE'),
  ('Bills & Utilities', 'lightning-bolt', '#4CC8BA'),
  ('Personal care', 'spa', '#EE8DB8'),
  ('Fitness', 'dumbbell', '#A98CF5'),
  ('Family', 'account-group', '#FF9F66')
) AS preset(name, icon, color)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.categories AS existing
  WHERE existing.user_id IS NULL AND existing.type = 'expense' AND lower(existing.name) = lower(preset.name)
);

-- The presets' order, the one a user sees until they reorder.
UPDATE public.categories AS category
SET display_order = preset.display_order
FROM (VALUES
  ('Food & Dining', 1), ('Groceries', 2), ('Coffee & Snacks', 3), ('Transportation', 4), ('Fuel', 5),
  ('Housing', 6), ('Bills & Utilities', 7), ('Shopping', 8), ('Personal care', 9), ('Healthcare', 10),
  ('Fitness', 11), ('Entertainment', 12), ('Subscriptions', 13), ('Education', 14), ('Family', 15),
  ('Travel', 16), ('Work', 17), ('Gifts & Donations', 18), ('Fees & Charges', 19), ('Other Expenses', 20)
) AS preset(name, display_order)
WHERE category.user_id IS NULL
  AND category.type = 'expense'
  AND category.name = preset.name
  AND category.display_order IS DISTINCT FROM preset.display_order;

-- Each retired preset and the active preset its rows move to.
CREATE TEMP TABLE category_moves AS
SELECT retired.id AS from_id, target.id AS to_id
FROM (VALUES
  ('Tolls', 'Transportation'),
  ('Transit', 'Transportation'),
  ('Takaful', 'Healthcare'),
  ('PTPTN', 'Education')
) AS move(from_name, to_name)
JOIN public.categories AS retired
  ON retired.user_id IS NULL AND retired.type = 'expense' AND retired.name = move.from_name
JOIN public.categories AS target
  ON target.user_id IS NULL AND target.type = 'expense' AND target.name = move.to_name AND target.is_active;

UPDATE public.transactions AS moved SET category_id = move.to_id
FROM category_moves AS move WHERE moved.category_id = move.from_id;

UPDATE public.proposed_transactions AS moved SET category_id = move.to_id
FROM category_moves AS move WHERE moved.category_id = move.from_id;

UPDATE public.recurring_overrides AS moved SET category_id = move.to_id
FROM category_moves AS move WHERE moved.category_id = move.from_id;

UPDATE public.auto_add_rules AS moved SET category_id = move.to_id
FROM category_moves AS move WHERE moved.category_id = move.from_id;

-- A budget is unique per user, category and currency, deleted rows included. Each user's live budgets
-- on retired presets add up per currency and target. A target row that exists takes the sum (on top of
-- its own amount while it is live, revived when it was deleted); otherwise the oldest retired row moves
-- across carrying the sum. Then every retired budget left is soft-deleted, so the month's total holds.
CREATE TEMP TABLE budget_moves AS
SELECT budget.user_id, budget.currency, move.to_id, sum(budget.amount) AS amount,
  (array_agg(budget.id ORDER BY budget.created_at, budget.id))[1] AS first_id
FROM public.category_budgets AS budget
JOIN category_moves AS move ON budget.category_id = move.from_id
WHERE NOT budget.deleted
GROUP BY budget.user_id, budget.currency, move.to_id;

UPDATE public.category_budgets AS target
SET amount = CASE WHEN target.deleted THEN 0 ELSE target.amount END + moved.amount, deleted = false
FROM budget_moves AS moved
WHERE target.user_id = moved.user_id
  AND target.currency = moved.currency
  AND target.category_id = moved.to_id;

UPDATE public.category_budgets AS budget
SET category_id = moved.to_id, amount = moved.amount
FROM budget_moves AS moved
WHERE budget.id = moved.first_id
  AND NOT EXISTS (
    SELECT 1 FROM public.category_budgets AS target
    WHERE target.user_id = moved.user_id AND target.currency = moved.currency AND target.category_id = moved.to_id
  );

UPDATE public.category_budgets AS budget
SET deleted = true
FROM category_moves AS move
WHERE budget.category_id = move.from_id AND NOT budget.deleted;

DROP TABLE budget_moves;
DROP TABLE category_moves;

UPDATE public.categories
SET is_active = false
WHERE user_id IS NULL
  AND type = 'expense'
  AND name IN ('Tolls', 'Transit')
  AND is_active;

CREATE TABLE IF NOT EXISTS public.user_category_prefs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted BOOLEAN NOT NULL DEFAULT false
);

-- Not unique: two offline devices can each arrange a category; the newest wins on read.
CREATE INDEX IF NOT EXISTS idx_user_category_prefs_user_category ON public.user_category_prefs(user_id, category_id);

DROP TRIGGER IF EXISTS update_user_category_prefs_updated_at ON public.user_category_prefs;
CREATE TRIGGER update_user_category_prefs_updated_at BEFORE UPDATE ON public.user_category_prefs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS enforce_owned_references ON public.user_category_prefs;
CREATE TRIGGER enforce_owned_references
  BEFORE INSERT OR UPDATE ON public.user_category_prefs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_owned_references(
    'category_id', 'categories'
  );

ALTER TABLE public.user_category_prefs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own category prefs" ON public.user_category_prefs;
CREATE POLICY "Users can manage own category prefs" ON public.user_category_prefs FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'user_category_prefs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_category_prefs;
  END IF;
END;
$$;
