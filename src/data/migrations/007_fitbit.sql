-- ============================================================================
-- fitnessOS — Migration 007: Fitbit through the Google Health API
-- ============================================================================
-- Non-destructive. Run in Supabase SQL Editor after 001–005.
-- ============================================================================

BEGIN;

-- Private Google sign-in tokens (service_role Edge Function ONLY)
CREATE TABLE IF NOT EXISTS public.fitbit_connections (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  refresh_token TEXT,
  oauth_state TEXT,
  oauth_expires_at TIMESTAMPTZ,
  redirect_uri TEXT,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_fitbit_connections_updated_at ON public.fitbit_connections;
CREATE TRIGGER trg_fitbit_connections_updated_at
  BEFORE UPDATE ON public.fitbit_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Zero client policies => the Data API blocks all anon/authenticated reads of the tokens.
ALTER TABLE public.fitbit_connections ENABLE ROW LEVEL SECURITY;

-- Workouts can now come from a Fitbit
ALTER TABLE public.activities DROP CONSTRAINT IF EXISTS activities_source_check;
ALTER TABLE public.activities ADD CONSTRAINT activities_source_check
  CHECK (source IN ('manual', 'gpx', 'zepp', 'strava', 'import', 'fitbit'));

COMMIT;
