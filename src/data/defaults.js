/**
 * Default seed presets for fitnessOS V2 (single-user Hybrid Athlete OS).
 * All presets are fully editable by the user after onboarding.
 */

export const BUILT_IN_ACTIVITY_TYPES = [
  { key: 'gym', label: 'Gym', emoji: '🏋️', color: '#f5b82e', defaultUnit: 'sessions', hasDistance: false, hasElevation: false },
  { key: 'badminton', label: 'Badminton', emoji: '🏸', color: '#22c55e', defaultUnit: 'sessions', hasDistance: false, hasElevation: false },
  { key: 'trekking', label: 'Trekking', emoji: '🥾', color: '#14b8a6', defaultUnit: 'treks', hasDistance: true, hasElevation: true },
  { key: 'running', label: 'Running', emoji: '🏃', color: '#38bdf8', defaultUnit: 'km', hasDistance: true, hasElevation: false },
  { key: 'walking', label: 'Walking', emoji: '🚶', color: '#94a3b8', defaultUnit: 'km', hasDistance: true, hasElevation: false },
  { key: 'cycling', label: 'Cycling', emoji: '🚴', color: '#a78bfa', defaultUnit: 'km', hasDistance: true, hasElevation: true },
  { key: 'swimming', label: 'Swimming', emoji: '🏊', color: '#06b6d4', defaultUnit: 'sessions', hasDistance: true, hasElevation: false },
  { key: 'yoga', label: 'Yoga / Mobility', emoji: '🧘', color: '#f472b6', defaultUnit: 'sessions', hasDistance: false, hasElevation: false },
]

export function getActivityMeta(activityType, customTypes = []) {
  const key = String(activityType || '').toLowerCase()
  const match =
    BUILT_IN_ACTIVITY_TYPES.find((t) => t.key === key) ||
    (customTypes || []).find((t) => t.key === key)
  if (match) return match
  const label = key ? key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Activity'
  return {
    key: key || 'other',
    label,
    emoji: '⚡',
    color: '#94a3b8',
    defaultUnit: 'sessions',
    hasDistance: true,
    hasElevation: false,
  }
}

export const SIGNAL_COLORS = {
  good: '#4ade80',
  ok: '#e2e8f0',
  watch: '#fbbf24',
  learning: '#94a3b8',
}

export const EXERCISE_CATEGORIES = ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Full Body']

export const DEFAULT_EXERCISES = [
  // Chest
  { slug: 'bench_press', name: 'Barbell Bench Press', category: 'Chest', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 8, default_rest_sec: 120 },
  { slug: 'incline_db_press', name: 'Incline Dumbbell Press', category: 'Chest', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'cable_crossover', name: 'Cable Chest Fly', category: 'Chest', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },
  { slug: 'dips', name: 'Chest Dips', category: 'Chest', equipment: 'Bodyweight', tracking_mode: 'bodyweight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'push_ups', name: 'Push-Ups', category: 'Chest', equipment: 'Bodyweight', tracking_mode: 'bodyweight_reps', default_sets: 3, default_reps: 15, default_rest_sec: 60 },

  // Back
  { slug: 'pull_ups', name: 'Pull-Ups', category: 'Back', equipment: 'Bodyweight', tracking_mode: 'bodyweight_reps', default_sets: 3, default_reps: 8, default_rest_sec: 120 },
  { slug: 'lat_pulldown', name: 'Lat Pulldown', category: 'Back', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'barbell_row', name: 'Barbell Bent-Over Row', category: 'Back', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 8, default_rest_sec: 90 },
  { slug: 'cable_row', name: 'Seated Cable Row', category: 'Back', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'db_row', name: 'Single-Arm DB Row', category: 'Back', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 60 },
  { slug: 'face_pull', name: 'Cable Face Pull', category: 'Back', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 15, default_rest_sec: 60 },
  { slug: 'deadlift', name: 'Conventional Deadlift', category: 'Back', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 5, default_rest_sec: 180 },

  // Shoulders
  { slug: 'overhead_press', name: 'Overhead Press (OHP)', category: 'Shoulders', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 8, default_rest_sec: 120 },
  { slug: 'db_shoulder_press', name: 'Seated DB Shoulder Press', category: 'Shoulders', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'lateral_raise', name: 'DB Lateral Raise', category: 'Shoulders', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 15, default_rest_sec: 60 },
  { slug: 'rear_delt_fly', name: 'Rear Delt Reverse Fly', category: 'Shoulders', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 15, default_rest_sec: 60 },

  // Legs (great carryover for trekking & badminton)
  { slug: 'barbell_squat', name: 'Barbell Back Squat', category: 'Legs', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 6, default_rest_sec: 150 },
  { slug: 'rdl', name: 'Romanian Deadlift (RDL)', category: 'Legs', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 8, default_rest_sec: 120 },
  { slug: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', category: 'Legs', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'leg_press', name: 'Leg Press', category: 'Legs', equipment: 'Machine', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 90 },
  { slug: 'leg_extension', name: 'Leg Extension', category: 'Legs', equipment: 'Machine', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },
  { slug: 'hamstring_curl', name: 'Lying Hamstring Curl', category: 'Legs', equipment: 'Machine', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },
  { slug: 'walking_lunge', name: 'Walking Lunges', category: 'Legs', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 90 },
  { slug: 'calf_raise', name: 'Standing Calf Raise', category: 'Legs', equipment: 'Machine', tracking_mode: 'weight_reps', default_sets: 4, default_reps: 15, default_rest_sec: 60 },

  // Arms
  { slug: 'barbell_curl', name: 'Barbell Bicep Curl', category: 'Arms', equipment: 'Barbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 10, default_rest_sec: 60 },
  { slug: 'hammer_curl', name: 'Dumbbell Hammer Curl', category: 'Arms', equipment: 'Dumbbell', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },
  { slug: 'tricep_pushdown', name: 'Tricep Rope Pushdown', category: 'Arms', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },
  { slug: 'overhead_tricep_ext', name: 'Overhead Cable Tricep Ext', category: 'Arms', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },

  // Core
  { slug: 'plank', name: 'Weighted Plank', category: 'Core', equipment: 'Bodyweight', tracking_mode: 'duration', default_sets: 3, default_reps: 60, default_rest_sec: 60 },
  { slug: 'hanging_leg_raise', name: 'Hanging Leg Raise', category: 'Core', equipment: 'Bodyweight', tracking_mode: 'bodyweight_reps', default_sets: 3, default_reps: 12, default_rest_sec: 60 },
  { slug: 'cable_crunch', name: 'Cable Rope Crunch', category: 'Core', equipment: 'Cable', tracking_mode: 'weight_reps', default_sets: 3, default_reps: 15, default_rest_sec: 60 },
]

function exConfig(slug, sets, reps, restSec, targetWeight = 0) {
  const base = DEFAULT_EXERCISES.find((e) => e.slug === slug)
  return {
    slug,
    name: base?.name || slug,
    category: base?.category || 'General',
    tracking_mode: base?.tracking_mode || 'weight_reps',
    default_sets: sets ?? base?.default_sets ?? 3,
    default_reps: reps ?? base?.default_reps ?? 10,
    default_rest_sec: restSec ?? base?.default_rest_sec ?? 90,
    target_weight: targetWeight,
  }
}

/**
 * Starter splits designed specifically for a realistic 3–4 day/week lifter
 * who also plays badminton and treks (sustainable recovery, strong legs & core).
 */
export const DEFAULT_ROUTINES = [
  {
    slug: 'upper_a',
    title: 'Upper A',
    subtitle: 'Chest • Back • Shoulders • Arms',
    schedule_tag: '4-Day UL',
    sort_order: 0,
    exercises: [
      exConfig('bench_press', 3, 8, 120),
      exConfig('barbell_row', 3, 8, 90),
      exConfig('overhead_press', 3, 8, 120),
      exConfig('lat_pulldown', 3, 10, 90),
      exConfig('lateral_raise', 3, 15, 60),
      exConfig('tricep_pushdown', 3, 12, 60),
    ],
  },
  {
    slug: 'lower_a',
    title: 'Lower A',
    subtitle: 'Quads • Glutes • Hamstrings • Core',
    schedule_tag: '4-Day UL',
    sort_order: 1,
    exercises: [
      exConfig('barbell_squat', 3, 6, 150),
      exConfig('rdl', 3, 8, 120),
      exConfig('bulgarian_split_squat', 3, 10, 90),
      exConfig('calf_raise', 4, 15, 60),
      exConfig('hanging_leg_raise', 3, 12, 60),
    ],
  },
  {
    slug: 'upper_b',
    title: 'Upper B',
    subtitle: 'Incline • Pull-Ups • Rear Delts • Arms',
    schedule_tag: '4-Day UL',
    sort_order: 2,
    exercises: [
      exConfig('incline_db_press', 3, 10, 90),
      exConfig('pull_ups', 3, 8, 120),
      exConfig('cable_row', 3, 10, 90),
      exConfig('face_pull', 3, 15, 60),
      exConfig('barbell_curl', 3, 10, 60),
      exConfig('overhead_tricep_ext', 3, 12, 60),
    ],
  },
  {
    slug: 'lower_b',
    title: 'Lower B + Core',
    subtitle: 'Trek & Court Durability',
    schedule_tag: '4-Day UL',
    sort_order: 3,
    exercises: [
      exConfig('deadlift', 3, 5, 180),
      exConfig('walking_lunge', 3, 12, 90),
      exConfig('hamstring_curl', 3, 12, 60),
      exConfig('leg_extension', 3, 12, 60),
      exConfig('plank', 3, 60, 60),
    ],
  },
  {
    slug: 'full_body',
    title: 'Full Body Express',
    subtitle: 'Great for 3-day or busy weeks',
    schedule_tag: '3-Day FB',
    sort_order: 4,
    exercises: [
      exConfig('barbell_squat', 3, 8, 120),
      exConfig('bench_press', 3, 8, 120),
      exConfig('cable_row', 3, 10, 90),
      exConfig('db_shoulder_press', 3, 10, 90),
      exConfig('rdl', 3, 8, 120),
      exConfig('hanging_leg_raise', 3, 12, 60),
    ],
  },
]

/**
 * Exact baseline BodyAnalyse report uploaded by the user (2026-12-24 14:23).
 * Male, Age 26, Height 181 cm.
 */
export const BASELINE_BODY_SCAN = {
  measured_at: '2026-12-24T14:23:00+05:30',
  scan_type: 'full_scan',
  weight_kg: 81.8,
  fat_free_mass_kg: 63.4,
  skeletal_muscle_kg: 35.9,
  body_fat_kg: 18.4,
  body_fat_pct: 22.5,
  visceral_fat: 8,
  subcutaneous_fat_pct: 19.6,
  whr: 0.9,
  bmi: 24.9,
  bmr_kcal: 1739,
  health_score: 76,
  body_age: 27,
  moisture_kg: 46.5,
  protein_kg: 12.6,
  inorganic_salt_kg: 4.3,
  segmental: {
    left_arm: { muscle_kg: 3.3, fat_kg: 1.1 },
    right_arm: { muscle_kg: 3.2, fat_kg: 1.1 },
    trunk: { muscle_kg: 28.0, fat_kg: 9.4 },
    left_leg: { muscle_kg: 10.1, fat_kg: 2.5 },
    right_leg: { muscle_kg: 10.1, fat_kg: 2.4 },
  },
  notes: 'Baseline BodyAnalyse report (NO. 2451). Classification: Fat Muscle Type — ideal for body recomposition.',
}

/**
 * Default editable goals tailored to the user's real lifestyle and recomp baseline.
 */
export const DEFAULT_GOALS = [
  {
    title: 'Gym Strength',
    category: 'activity',
    activity_type: 'gym',
    metric: 'sessions',
    target_value: 3,
    baseline_value: 0,
    unit: 'sessions',
    period: 'weekly',
    direction: 'at_least',
    sort_order: 0,
    notes: 'Aim for 3–4 quality sessions per week — recovery days count.',
  },
  {
    title: 'Badminton Sessions',
    category: 'activity',
    activity_type: 'badminton',
    metric: 'sessions',
    target_value: 1,
    baseline_value: 0,
    unit: 'sessions',
    period: 'weekly',
    direction: 'at_least',
    sort_order: 1,
    notes: 'Great cardio & agility alongside strength training.',
  },
  {
    title: 'Monthly Trek',
    category: 'activity',
    activity_type: 'trekking',
    metric: 'sessions',
    target_value: 1,
    baseline_value: 0,
    unit: 'trek',
    period: 'monthly',
    direction: 'at_least',
    sort_order: 2,
    notes: 'Import the .GPX from Amazfit T-Rex 3 / Strava after each trek.',
  },
  {
    title: 'Body Fat % (Recomp)',
    category: 'body_comp',
    activity_type: null,
    metric: 'body_fat_pct',
    target_value: 17.5,
    baseline_value: 22.5,
    unit: '%',
    period: 'target_date',
    direction: 'at_most',
    target_date: '2027-04-30',
    sort_order: 3,
    notes: 'Trim ~5% body fat steadily while preserving skeletal muscle.',
  },
  {
    title: 'Preserve Skeletal Muscle',
    category: 'body_comp',
    activity_type: null,
    metric: 'skeletal_muscle_kg',
    target_value: 36.5,
    baseline_value: 35.9,
    unit: 'kg',
    period: 'target_date',
    direction: 'at_least',
    target_date: '2027-04-30',
    sort_order: 4,
    notes: 'Keep/build muscle above the Dec 24 baseline (35.9 kg).',
  },
  {
    title: 'Visceral Fat Index',
    category: 'body_comp',
    activity_type: null,
    metric: 'visceral_fat',
    target_value: 6,
    baseline_value: 8,
    unit: 'idx',
    period: 'target_date',
    direction: 'at_most',
    target_date: '2027-04-30',
    sort_order: 5,
    notes: 'Focus on trunk fat reduction via strength + badminton + steps.',
  },
]
