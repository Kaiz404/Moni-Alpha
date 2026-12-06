-- What users send from inside the app (#195): a report on one of Moni chat's AI answers, which
-- Google Play's AI-generated content policy asks for, and Report a problem in Profile and Settings,
-- which stands in for a support email. Insert only: a user can't read, change or delete a report
-- once sent. The owner reads them in the dashboard. `context` is what the app attaches by itself
-- (app version and build, platform, OS version, device, route), shaped by `reportContextSchema`.
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('ai_answer', 'problem')),
  -- A problem's words.
  message text CHECK (char_length(message) BETWEEN 1 AND 2000),
  -- The reason picked for an AI answer, when one was.
  reason text CHECK (reason IN ('wrong', 'harmful', 'other')),
  -- The answer as the user saw it, the question it answered, and the chat message's id on that device.
  answer text CHECK (char_length(answer) BETWEEN 1 AND 8000),
  question text CHECK (char_length(question) <= 2000),
  chat_message_id text CHECK (char_length(chat_message_id) <= 100),
  context jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(context) = 'object' AND pg_column_size(context) <= 4096),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (kind = 'problem' AND message IS NOT NULL AND reason IS NULL AND answer IS NULL AND question IS NULL AND chat_message_id IS NULL)
    OR (kind = 'ai_answer' AND answer IS NOT NULL AND message IS NULL)
  )
);

CREATE INDEX reports_user ON public.reports (user_id);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own reports can be sent" ON public.reports
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- No select, update or delete for clients, and the server sets the id and the time.
REVOKE ALL ON public.reports FROM anon, authenticated;
GRANT INSERT (user_id, kind, message, reason, answer, question, chat_message_id, context) ON public.reports TO authenticated;
