-- ============================================================================
-- fitnessOS V3 — Migration 004: Daily Habit Check-ins & Onboarding Fields
-- ============================================================================
-- Additive, non-destructive. Safe to run after 001–003.
-- Stores lightweight per-date habit check-ins (protein, water, sleep) in
-- user_profiles.daily_habits (keyed by YYYY-MM-DD) so they sync across devices.
-- ============================================================================

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS daily_habits JSONB NOT NULL DEFAULT '{}'::jsonb;
