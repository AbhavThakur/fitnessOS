-- ============================================================================
-- fitnessOS V3 — Migration 006: Keep queries fast as history grows
-- ============================================================================
-- Non-destructive. Run in Supabase SQL Editor after 001–005.
-- The app works with or without it; it matters once there are many rows or users.
-- ============================================================================

BEGIN;

-- Loading all sets newest-first had no matching index
CREATE INDEX IF NOT EXISTS idx_workout_sets_user_completed
  ON public.workout_sets (user_id, completed_at DESC);

-- Deleting a routine scans every session without this
CREATE INDEX IF NOT EXISTS idx_workout_sessions_routine
  ON public.workout_sessions (routine_id);

-- (SELECT auth.uid()) runs once per query instead of once per row
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_profiles',
    'exercises',
    'routines',
    'workout_sessions',
    'workout_sets',
    'activities',
    'body_scans',
    'goals',
    'watch_telemetry'
  ]
  LOOP
    EXECUTE format(
      'ALTER POLICY "owner_all_%s" ON public.%I USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);',
      tbl, tbl
    );
  END LOOP;
END $$;

ALTER FUNCTION public.set_updated_at() SET search_path = '';

COMMIT;
