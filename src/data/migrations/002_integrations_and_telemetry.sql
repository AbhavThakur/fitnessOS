-- ============================================================================
-- fitnessOS V2 — Migration 002: Strava Sync & Headless Watch Telemetry Tokens
-- ============================================================================
-- Additive, non-destructive. Safe to run in Supabase SQL Editor after 001.
-- ============================================================================

-- 1. Idempotent external sync key on activities (prevents duplicate Strava rows)
ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS external_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_user_source_external
  ON public.activities (user_id, source, external_id)
  WHERE external_id IS NOT NULL;

-- 2. Private Strava OAuth tokens (ONLY accessible by Edge Functions via service_role!)
CREATE TABLE IF NOT EXISTS public.strava_connections (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  strava_athlete_id BIGINT NOT NULL,
  athlete_name TEXT DEFAULT '',
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  last_synced_at TIMESTAMPTZ,
  last_imported_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_strava_connections_updated_at ON public.strava_connections;
CREATE TRIGGER trg_strava_connections_updated_at
  BEFORE UPDATE ON public.strava_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS with NO client policies => completely invisible to anon/authenticated Data API;
-- Edge Functions use SUPABASE_SERVICE_ROLE_KEY to read/write securely.
ALTER TABLE public.strava_connections ENABLE ROW LEVEL SECURITY;

-- 3. Hashed per-user Watch Telemetry Ingest Tokens (plaintext NEVER stored in DB)
CREATE TABLE IF NOT EXISTS public.watch_ingest_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Amazfit T-Rex 3',
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_watch_ingest_tokens_user
  ON public.watch_ingest_tokens (user_id, created_at DESC);

ALTER TABLE public.watch_ingest_tokens ENABLE ROW LEVEL SECURITY;

-- Users may read their own token metadata (hash is non-reversible) and revoke/delete them;
-- creation happens via Edge Function (service_role) or authenticated insert of a client-hashed token.
DROP POLICY IF EXISTS "owner_read_watch_tokens" ON public.watch_ingest_tokens;
CREATE POLICY "owner_read_watch_tokens"
  ON public.watch_ingest_tokens
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_delete_watch_tokens" ON public.watch_ingest_tokens;
CREATE POLICY "owner_delete_watch_tokens"
  ON public.watch_ingest_tokens
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Restrict column selection exposure so even token_hash is unnecessary in UI queries
-- (Edge Function queries token_hash via service_role).
