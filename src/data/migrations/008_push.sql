-- ============================================================================
-- Migration 008: where to send each device's reminder
-- ============================================================================
-- Additive. Each person can only see and change their own devices.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  -- Only the browsers' own push services, so the server cannot be pointed elsewhere
  endpoint TEXT PRIMARY KEY CHECK (
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  remind_hour SMALLINT NOT NULL DEFAULT 18 CHECK (remind_hour BETWEEN 6 AND 21),
  time_zone TEXT NOT NULL DEFAULT 'UTC',
  tone TEXT NOT NULL DEFAULT 'playful' CHECK (tone IN ('playful', 'gentle')),
  last_sent_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_id_idx
  ON public.push_subscriptions (user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "own push subscriptions" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
