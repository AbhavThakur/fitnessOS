-- ============================================================================
-- fitnessOS V3 — Migration 005: Make Intervals.icu sync upserts work
-- ============================================================================
-- Non-destructive. Run in Supabase SQL Editor after 001–004.
-- ON CONFLICT (cols) cannot match a partial unique index, so every sync failed with 42P10.
-- NULLs are distinct in unique indexes, so manual rows without these keys are unaffected.
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS public.idx_activities_user_source_external;
CREATE UNIQUE INDEX idx_activities_user_source_external
  ON public.activities (user_id, source, external_id);

DROP INDEX IF EXISTS public.idx_watch_telemetry_user_wellness_date;
CREATE UNIQUE INDEX idx_watch_telemetry_user_wellness_date
  ON public.watch_telemetry (user_id, wellness_date);

COMMIT;
