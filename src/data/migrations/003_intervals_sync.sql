-- ============================================================================
-- fitnessOS V2 — Migration 003: Replace Paid Strava with Free Intervals.icu
-- ============================================================================
-- Run in Supabase SQL Editor after 001 & 002.
-- Keeps RLS strictly enabled on every table.
-- ============================================================================

-- 1. Remove unused paid Strava connections table
DROP TABLE IF EXISTS public.strava_connections;

-- 2. Private Intervals.icu personal API key storage (service_role Edge Function ONLY)
CREATE TABLE IF NOT EXISTS public.intervals_connections (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  athlete_id TEXT NOT NULL DEFAULT '0',
  api_key TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ,
  last_activities_count INTEGER NOT NULL DEFAULT 0,
  last_wellness_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_intervals_connections_updated_at ON public.intervals_connections;
CREATE TRIGGER trg_intervals_connections_updated_at
  BEFORE UPDATE ON public.intervals_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Zero client policies => Data API blocks all anon/authenticated reads of api_key.
ALTER TABLE public.intervals_connections ENABLE ROW LEVEL SECURITY;

-- 3. Extend watch_telemetry for idempotent daily Intervals.icu wellness sync
ALTER TABLE public.watch_telemetry
  ADD COLUMN IF NOT EXISTS wellness_date DATE,
  ADD COLUMN IF NOT EXISTS hrv NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS ctl NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS atl NUMERIC(5,1);

CREATE UNIQUE INDEX IF NOT EXISTS idx_watch_telemetry_user_wellness_date
  ON public.watch_telemetry (user_id, wellness_date)
  WHERE wellness_date IS NOT NULL;
