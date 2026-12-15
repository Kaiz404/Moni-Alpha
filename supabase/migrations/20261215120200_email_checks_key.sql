-- The project's Realtime publication covers every table and publishes deletes, so a table needs a
-- replica identity before email_has_account can prune it. A primary key gives it one.
ALTER TABLE public.email_checks ADD COLUMN id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY;
