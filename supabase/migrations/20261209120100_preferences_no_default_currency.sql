-- A new account has no main currency until it picks one: the column default stops writing MYR, so
-- the web's guide can tell a sign-up from a pick and offer the browser's currency (#164). Every read
-- (userPreferencesSchema, selectMainCurrency, the web shell) still counts a missing currency as MYR,
-- so the phone starts in MYR as before. Stored rows keep what they have. Safe to run again.
ALTER TABLE public.profiles ALTER COLUMN preferences SET DEFAULT '{
  "theme": "system",
  "notifications_enabled": true
}'::jsonb;
