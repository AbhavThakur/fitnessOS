/** What a new account starts with. Everything can be edited after setup. */

export const BUILT_IN_ACTIVITY_TYPES = [
  {
    key: "gym",
    label: "Gym",
    color: "var(--gym)",
    defaultUnit: "sessions",
    hasDistance: false,
    hasElevation: false,
  },
  {
    key: "badminton",
    label: "Badminton",
    color: "var(--badminton)",
    defaultUnit: "sessions",
    hasDistance: false,
    hasElevation: false,
  },
  {
    key: "trekking",
    label: "Trekking",
    color: "var(--trekking)",
    defaultUnit: "treks",
    hasDistance: true,
    hasElevation: true,
  },
  {
    key: "running",
    label: "Running",
    color: "var(--running)",
    defaultUnit: "km",
    hasDistance: true,
    hasElevation: false,
  },
  {
    key: "walking",
    label: "Walking",
    color: "var(--walking)",
    defaultUnit: "km",
    hasDistance: true,
    hasElevation: false,
  },
  {
    key: "cycling",
    label: "Cycling",
    color: "var(--cycling)",
    defaultUnit: "km",
    hasDistance: true,
    hasElevation: true,
  },
  {
    key: "swimming",
    label: "Swimming",
    color: "var(--swimming)",
    defaultUnit: "sessions",
    hasDistance: true,
    hasElevation: false,
  },
  {
    key: "yoga",
    label: "Yoga / Mobility",
    color: "var(--yoga)",
    defaultUnit: "sessions",
    hasDistance: false,
    hasElevation: false,
  },
];

export function getActivityMeta(activityType, customTypes = []) {
  const key = String(activityType || "").toLowerCase();
  const builtIn = BUILT_IN_ACTIVITY_TYPES.find((t) => t.key === key);
  if (builtIn) return builtIn;
  const custom = (customTypes || []).find((t) => t.key === key);
  // Saved custom types carry a fixed colour that is unreadable in one of the themes
  if (custom) return { ...custom, color: "var(--custom)" };
  const label = key
    ? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "Activity";
  return {
    key: key || "other",
    label,
    color: "var(--walking)",
    defaultUnit: "sessions",
    hasDistance: true,
    hasElevation: false,
  };
}

export const BODY_LOOK = {
  body_fat_pct: { art: "flame", color: "var(--yoga)" },
  skeletal_muscle_kg: { art: "muscle", color: "var(--cycling)" },
  visceral_fat: { art: "tape", color: "var(--teal)" },
  weight_kg: { art: "scale", color: "var(--running)" },
};

export const EXERCISE_CATEGORIES = [
  "Chest",
  "Back",
  "Shoulders",
  "Legs",
  "Arms",
  "Core",
  "Full Body",
];

export const DEFAULT_EXERCISES = [
  // Chest
  {
    slug: "bench_press",
    name: "Barbell Bench Press",
    category: "Chest",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 8,
    default_rest_sec: 120,
  },
  {
    slug: "incline_db_press",
    name: "Incline Dumbbell Press",
    category: "Chest",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "cable_crossover",
    name: "Cable Chest Fly",
    category: "Chest",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "dips",
    name: "Chest Dips",
    category: "Chest",
    equipment: "Bodyweight",
    tracking_mode: "bodyweight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "push_ups",
    name: "Push-Ups",
    category: "Chest",
    equipment: "Bodyweight",
    tracking_mode: "bodyweight_reps",
    default_sets: 3,
    default_reps: 15,
    default_rest_sec: 60,
  },

  // Back
  {
    slug: "pull_ups",
    name: "Pull-Ups",
    category: "Back",
    equipment: "Bodyweight",
    tracking_mode: "bodyweight_reps",
    default_sets: 3,
    default_reps: 8,
    default_rest_sec: 120,
  },
  {
    slug: "lat_pulldown",
    name: "Lat Pulldown",
    category: "Back",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "barbell_row",
    name: "Barbell Bent-Over Row",
    category: "Back",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 8,
    default_rest_sec: 90,
  },
  {
    slug: "cable_row",
    name: "Seated Cable Row",
    category: "Back",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "db_row",
    name: "Single-Arm DB Row",
    category: "Back",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 60,
  },
  {
    slug: "face_pull",
    name: "Cable Face Pull",
    category: "Back",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 15,
    default_rest_sec: 60,
  },
  {
    slug: "deadlift",
    name: "Conventional Deadlift",
    category: "Back",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 5,
    default_rest_sec: 180,
  },

  // Shoulders
  {
    slug: "overhead_press",
    name: "Overhead Press (OHP)",
    category: "Shoulders",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 8,
    default_rest_sec: 120,
  },
  {
    slug: "db_shoulder_press",
    name: "Seated DB Shoulder Press",
    category: "Shoulders",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "lateral_raise",
    name: "DB Lateral Raise",
    category: "Shoulders",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 15,
    default_rest_sec: 60,
  },
  {
    slug: "rear_delt_fly",
    name: "Rear Delt Reverse Fly",
    category: "Shoulders",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 15,
    default_rest_sec: 60,
  },

  // Legs (great carryover for trekking & badminton)
  {
    slug: "barbell_squat",
    name: "Barbell Back Squat",
    category: "Legs",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 6,
    default_rest_sec: 150,
  },
  {
    slug: "rdl",
    name: "Romanian Deadlift (RDL)",
    category: "Legs",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 8,
    default_rest_sec: 120,
  },
  {
    slug: "bulgarian_split_squat",
    name: "Bulgarian Split Squat",
    category: "Legs",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "leg_press",
    name: "Leg Press",
    category: "Legs",
    equipment: "Machine",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "leg_extension",
    name: "Leg Extension",
    category: "Legs",
    equipment: "Machine",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "hamstring_curl",
    name: "Lying Hamstring Curl",
    category: "Legs",
    equipment: "Machine",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "walking_lunge",
    name: "Walking Lunges",
    category: "Legs",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 90,
  },
  {
    slug: "calf_raise",
    name: "Standing Calf Raise",
    category: "Legs",
    equipment: "Machine",
    tracking_mode: "weight_reps",
    default_sets: 4,
    default_reps: 15,
    default_rest_sec: 60,
  },

  // Arms
  {
    slug: "barbell_curl",
    name: "Barbell Bicep Curl",
    category: "Arms",
    equipment: "Barbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 60,
  },
  {
    slug: "hammer_curl",
    name: "Dumbbell Hammer Curl",
    category: "Arms",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "tricep_pushdown",
    name: "Tricep Rope Pushdown",
    category: "Arms",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "overhead_tricep_ext",
    name: "Overhead Cable Tricep Ext",
    category: "Arms",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },

  // Core
  {
    slug: "plank",
    name: "Weighted Plank",
    category: "Core",
    equipment: "Bodyweight",
    tracking_mode: "duration",
    default_sets: 3,
    default_reps: 60,
    default_rest_sec: 60,
  },
  {
    slug: "hanging_leg_raise",
    name: "Hanging Leg Raise",
    category: "Core",
    equipment: "Bodyweight",
    tracking_mode: "bodyweight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "cable_crunch",
    name: "Cable Rope Crunch",
    category: "Core",
    equipment: "Cable",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 15,
    default_rest_sec: 60,
  },

  // Home
  {
    slug: "chair_stand",
    name: "Chair Stand",
    category: "Legs",
    equipment: "Bodyweight",
    tracking_mode: "bodyweight_reps",
    default_sets: 2,
    default_reps: 10,
    default_rest_sec: 60,
  },
  {
    slug: "goblet_squat",
    name: "Goblet Squat",
    category: "Legs",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "db_rdl",
    name: "Dumbbell Romanian Deadlift",
    category: "Legs",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
  {
    slug: "glute_bridge",
    name: "Glute Bridge",
    category: "Legs",
    equipment: "Bodyweight",
    tracking_mode: "bodyweight_reps",
    default_sets: 3,
    default_reps: 12,
    default_rest_sec: 60,
  },
  {
    slug: "db_standing_press",
    name: "Standing Dumbbell Press",
    category: "Shoulders",
    equipment: "Dumbbell",
    tracking_mode: "weight_reps",
    default_sets: 3,
    default_reps: 10,
    default_rest_sec: 90,
  },
];

/** Accounts made earlier also get the exercises added since. */
export const withNewExercises = (mine) =>
  mine.length === 0
    ? mine
    : [
        ...mine,
        ...DEFAULT_EXERCISES.filter(
          (d) => !mine.some((e) => e.slug === d.slug),
        ),
      ];

function exConfig(slug, sets, reps, restSec, targetWeight = 0) {
  const base = DEFAULT_EXERCISES.find((e) => e.slug === slug);
  return {
    slug,
    name: base?.name || slug,
    category: base?.category || "General",
    tracking_mode: base?.tracking_mode || "weight_reps",
    default_sets: sets ?? base?.default_sets ?? 3,
    default_reps: reps ?? base?.default_reps ?? 10,
    default_rest_sec: restSec ?? base?.default_rest_sec ?? 90,
    target_weight: targetWeight,
  };
}

/**
 * Starter splits designed specifically for a realistic 3–4 day/week lifter
 * who also plays badminton and treks (sustainable recovery, strong legs & core).
 */
export const DEFAULT_ROUTINES = [
  {
    slug: "upper_a",
    title: "Upper A",
    subtitle: "Chest • Back • Shoulders • Arms",
    schedule_tag: "4-Day UL",
    sort_order: 0,
    exercises: [
      exConfig("bench_press", 3, 8, 120),
      exConfig("barbell_row", 3, 8, 90),
      exConfig("overhead_press", 3, 8, 120),
      exConfig("lat_pulldown", 3, 10, 90),
      exConfig("lateral_raise", 3, 15, 60),
      exConfig("tricep_pushdown", 3, 12, 60),
    ],
  },
  {
    slug: "lower_a",
    title: "Lower A",
    subtitle: "Quads • Glutes • Hamstrings • Core",
    schedule_tag: "4-Day UL",
    sort_order: 1,
    exercises: [
      exConfig("barbell_squat", 3, 6, 150),
      exConfig("rdl", 3, 8, 120),
      exConfig("bulgarian_split_squat", 3, 10, 90),
      exConfig("calf_raise", 4, 15, 60),
      exConfig("hanging_leg_raise", 3, 12, 60),
    ],
  },
  {
    slug: "upper_b",
    title: "Upper B",
    subtitle: "Incline • Pull-Ups • Rear Delts • Arms",
    schedule_tag: "4-Day UL",
    sort_order: 2,
    exercises: [
      exConfig("incline_db_press", 3, 10, 90),
      exConfig("pull_ups", 3, 8, 120),
      exConfig("cable_row", 3, 10, 90),
      exConfig("face_pull", 3, 15, 60),
      exConfig("barbell_curl", 3, 10, 60),
      exConfig("overhead_tricep_ext", 3, 12, 60),
    ],
  },
  {
    slug: "lower_b",
    title: "Lower B + Core",
    subtitle: "Trek & Court Durability",
    schedule_tag: "4-Day UL",
    sort_order: 3,
    exercises: [
      exConfig("deadlift", 3, 5, 180),
      exConfig("walking_lunge", 3, 12, 90),
      exConfig("hamstring_curl", 3, 12, 60),
      exConfig("leg_extension", 3, 12, 60),
      exConfig("plank", 3, 60, 60),
    ],
  },
  {
    slug: "full_body",
    title: "Full Body Express",
    subtitle: "Great for 3-day or busy weeks",
    schedule_tag: "3-Day FB",
    sort_order: 4,
    exercises: [
      exConfig("barbell_squat", 3, 8, 120),
      exConfig("bench_press", 3, 8, 120),
      exConfig("cable_row", 3, 10, 90),
      exConfig("db_shoulder_press", 3, 10, 90),
      exConfig("rdl", 3, 8, 120),
      exConfig("hanging_leg_raise", 3, 12, 60),
    ],
  },
];

/** Two short beginner days with dumbbells and a chair. The weight is asked at the first set. */
const HOME_ROUTINES = [
  {
    slug: "home_a",
    title: "Home A",
    subtitle: "Legs, shoulders and back",
    schedule_tag: "Home",
    sort_order: 0,
    exercises: [
      exConfig("chair_stand", 2, 10, 60),
      exConfig("db_standing_press", 2, 10, 60),
      exConfig("db_row", 2, 10, 60),
      exConfig("glute_bridge", 2, 12, 60),
    ],
  },
  {
    slug: "home_b",
    title: "Home B",
    subtitle: "Legs, hips and arms",
    schedule_tag: "Home",
    sort_order: 1,
    exercises: [
      exConfig("goblet_squat", 2, 10, 60),
      exConfig("db_rdl", 2, 10, 60),
      exConfig("lateral_raise", 2, 10, 60),
      exConfig("hammer_curl", 2, 10, 60),
    ],
  },
];

/** The workouts a new account starts with. */
export function starterRoutines(style) {
  if (style === "home") return HOME_ROUTINES;
  if (style === "full_body")
    return DEFAULT_ROUTINES.filter((r) => r.slug === "full_body");
  return style === "upper_lower" ? DEFAULT_ROUTINES : [];
}
