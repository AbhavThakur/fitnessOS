-- ============================================================================
-- fitnessOS V2 — Clean Single-User Hybrid Athlete Schema
-- ============================================================================
-- WARNING: This migration drops the legacy V1 unrestricted tables (confirmed
-- fresh start) and creates normalized, RLS-locked tables scoped to auth.uid().
-- Safe to run in Supabase SQL Editor.
-- ============================================================================

-- 1. Drop legacy V1 tables (clean fresh start)
DROP TABLE IF EXISTS public.prs CASCADE;
DROP TABLE IF EXISTS public.badminton_matches CASCADE;
DROP TABLE IF EXISTS public.running_sessions CASCADE;
DROP TABLE IF EXISTS public.workout_logs CASCADE;
DROP TABLE IF EXISTS public.gym_routines CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- Drop V2 tables only if re-running intentionally (comment out after first run)
-- DROP TABLE IF EXISTS public.watch_telemetry CASCADE;
-- DROP TABLE IF EXISTS public.goals CASCADE;
-- DROP TABLE IF EXISTS public.body_scans CASCADE;
-- DROP TABLE IF EXISTS public.activities CASCADE;
-- DROP TABLE IF EXISTS public.workout_sets CASCADE;
-- DROP TABLE IF EXISTS public.workout_sessions CASCADE;
-- DROP TABLE IF EXISTS public.routines CASCADE;
-- DROP TABLE IF EXISTS public.exercises CASCADE;
-- DROP TABLE IF EXISTS public.user_profiles CASCADE;

-- Helper trigger function for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. User Profile (single row per authenticated user)
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  height_cm NUMERIC(5,1) DEFAULT 181,
  birth_year INTEGER DEFAULT 2000,
  sex TEXT DEFAULT 'M' CHECK (sex IN ('M', 'F', 'Other')),
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  week_starts_on TEXT NOT NULL DEFAULT 'monday' CHECK (week_starts_on IN ('monday', 'sunday')),
  preferred_gym_days INTEGER NOT NULL DEFAULT 3 CHECK (preferred_gym_days BETWEEN 1 AND 7),
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  custom_activity_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Exercise Catalog (user-owned + seeded presets)
CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  equipment TEXT NOT NULL DEFAULT 'Barbell',
  tracking_mode TEXT NOT NULL DEFAULT 'weight_reps' CHECK (tracking_mode IN ('weight_reps', 'bodyweight_reps', 'duration')),
  default_sets INTEGER NOT NULL DEFAULT 3 CHECK (default_sets BETWEEN 1 AND 15),
  default_reps INTEGER NOT NULL DEFAULT 10 CHECK (default_reps BETWEEN 1 AND 300),
  default_rest_sec INTEGER NOT NULL DEFAULT 90 CHECK (default_rest_sec BETWEEN 10 AND 600),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

-- 4. Workout Routines / Splits (strict uniform JSONB array of exercise config objects)
CREATE TABLE IF NOT EXISTS public.routines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  schedule_tag TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

-- 5. Strength Workout Sessions
CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  routine_id UUID REFERENCES public.routines(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  total_sets INTEGER NOT NULL DEFAULT 0 CHECK (total_sets >= 0),
  working_sets INTEGER NOT NULL DEFAULT 0 CHECK (working_sets >= 0),
  total_volume_kg NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_volume_kg >= 0),
  avg_hr INTEGER CHECK (avg_hr IS NULL OR (avg_hr BETWEEN 30 AND 240)),
  peak_hr INTEGER CHECK (peak_hr IS NULL OR (peak_hr BETWEEN 30 AND 240)),
  calories INTEGER CHECK (calories IS NULL OR calories >= 0),
  rpe SMALLINT CHECK (rpe IS NULL OR (rpe BETWEEN 1 AND 10)),
  notes TEXT DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'zepp', 'strava', 'import')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Normalized Workout Sets (makes progression & 1RM queries fast and reliable)
CREATE TABLE IF NOT EXISTS public.workout_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  exercise_slug TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  set_number INTEGER NOT NULL CHECK (set_number >= 1),
  weight_kg NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (weight_kg >= 0),
  reps INTEGER NOT NULL DEFAULT 0 CHECK (reps >= 0),
  duration_sec INTEGER CHECK (duration_sec IS NULL OR duration_sec >= 0),
  is_warmup BOOLEAN NOT NULL DEFAULT false,
  rpe SMALLINT CHECK (rpe IS NULL OR (rpe BETWEEN 1 AND 10)),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Unified Multi-Sport Activities (Badminton, Trekking, Running, Custom)
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  distance_km NUMERIC(7,3) CHECK (distance_km IS NULL OR distance_km >= 0),
  elevation_gain_m INTEGER CHECK (elevation_gain_m IS NULL OR elevation_gain_m >= 0),
  calories INTEGER CHECK (calories IS NULL OR calories >= 0),
  avg_hr INTEGER CHECK (avg_hr IS NULL OR (avg_hr BETWEEN 30 AND 240)),
  peak_hr INTEGER CHECK (peak_hr IS NULL OR (peak_hr BETWEEN 30 AND 240)),
  effort SMALLINT CHECK (effort IS NULL OR (effort BETWEEN 1 AND 5)),
  notes TEXT DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  route_points JSONB,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'gpx', 'zepp', 'strava', 'import')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Body Composition Scans & Quick Weigh-ins
CREATE TABLE IF NOT EXISTS public.body_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scan_type TEXT NOT NULL DEFAULT 'full_scan' CHECK (scan_type IN ('full_scan', 'weigh_in')),
  weight_kg NUMERIC(5,2) NOT NULL CHECK (weight_kg > 20 AND weight_kg < 350),
  fat_free_mass_kg NUMERIC(5,2),
  skeletal_muscle_kg NUMERIC(5,2),
  body_fat_kg NUMERIC(5,2),
  body_fat_pct NUMERIC(4,1) CHECK (body_fat_pct IS NULL OR (body_fat_pct BETWEEN 2 AND 70)),
  visceral_fat SMALLINT CHECK (visceral_fat IS NULL OR (visceral_fat BETWEEN 1 AND 40)),
  subcutaneous_fat_pct NUMERIC(4,1),
  whr NUMERIC(4,2),
  bmi NUMERIC(4,1),
  bmr_kcal INTEGER,
  health_score SMALLINT,
  body_age SMALLINT,
  moisture_kg NUMERIC(5,2),
  protein_kg NUMERIC(5,2),
  inorganic_salt_kg NUMERIC(5,2),
  segmental JSONB,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Customizable Personal Goals
CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('activity', 'body_comp', 'strength', 'custom')),
  activity_type TEXT,
  metric TEXT NOT NULL,
  target_value NUMERIC(10,2) NOT NULL CHECK (target_value > 0),
  baseline_value NUMERIC(10,2),
  unit TEXT NOT NULL DEFAULT 'sessions',
  period TEXT NOT NULL DEFAULT 'weekly' CHECK (period IN ('weekly', 'monthly', 'target_date')),
  direction TEXT NOT NULL DEFAULT 'at_least' CHECK (direction IN ('at_least', 'at_most')),
  target_date DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Optional Watch Telemetry (kept completely separate from workouts!)
CREATE TABLE IF NOT EXISTS public.watch_telemetry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  device TEXT NOT NULL DEFAULT 'Amazfit T-Rex 3',
  battery_pct SMALLINT CHECK (battery_pct IS NULL OR (battery_pct BETWEEN 0 AND 100)),
  resting_hr INTEGER,
  hr_current INTEGER,
  hr_min INTEGER,
  hr_max INTEGER,
  sleep_score SMALLINT,
  sleep_total_min INTEGER,
  sleep_deep_min INTEGER,
  steps INTEGER,
  calories INTEGER,
  spo2 SMALLINT,
  stress SMALLINT,
  vo2_max NUMERIC(4,1),
  training_load INTEGER,
  recovery_hours INTEGER,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Indexes for fast local-window queries
CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_started ON public.workout_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_workout_sets_user_exercise ON public.workout_sets (user_id, exercise_slug, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_workout_sets_session ON public.workout_sets (session_id);
CREATE INDEX IF NOT EXISTS idx_activities_user_started ON public.activities (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_user_type ON public.activities (user_id, activity_type, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_body_scans_user_measured ON public.body_scans (user_id, measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_goals_user_status ON public.goals (user_id, status, sort_order);
CREATE INDEX IF NOT EXISTS idx_watch_telemetry_user_recorded ON public.watch_telemetry (user_id, recorded_at DESC);

-- Triggers
DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_routines_updated_at ON public.routines;
CREATE TRIGGER trg_routines_updated_at
  BEFORE UPDATE ON public.routines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_goals_updated_at ON public.goals;
CREATE TRIGGER trg_goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Enable Row Level Security (RLS) on EVERY table
-- ============================================================================
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_telemetry ENABLE ROW LEVEL SECURITY;

-- Strict owner-only policies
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
    EXECUTE format('DROP POLICY IF EXISTS "owner_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "owner_all_%s" ON public.%I FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
      tbl, tbl
    );
  END LOOP;
END $$;
