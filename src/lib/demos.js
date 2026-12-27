/** 3D demos of the MIT-licensed TalktoFit project, opened on its own site. */

const SITE = "https://cihataykas.github.io/talktofit-3d-exercises/";

export const DEMOS = {
  bench_press: "barbell-bench-press",
  incline_db_press: "dumbbell-incline-bench-press",
  cable_crossover: "cable-pec-fly",
  dips: "parallel-bar-dips",
  push_ups: "push-up",
  pull_ups: "wide-grip-pull-up",
  lat_pulldown: "lat-pulldown",
  barbell_row: "barbell-bent-over-row",
  cable_row: "machine-seated-cable-row",
  db_row: "dumbbell-single-arm-row",
  face_pull: "cable-rope-face-pulls",
  deadlift: "barbell-deadlift",
  overhead_press: "barbell-overhead-press",
  db_shoulder_press: "dumbbell-seated-overhead-press",
  lateral_raise: "dumbbell-lateral-raise",
  rear_delt_fly: "dumbbell-rear-delt-fly",
  barbell_squat: "barbell-squat",
  rdl: "barbell-romanian-deadlift",
  bulgarian_split_squat: "bulgarian-split-squat",
  leg_press: "machine-leg-press",
  leg_extension: "machine-leg-extension",
  hamstring_curl: "lying-leg-curl",
  walking_lunge: "walking-lunge",
  calf_raise: "standing-calf-raise-machine",
  barbell_curl: "barbell-curl",
  hammer_curl: "dumbbell-hammer-curl",
  tricep_pushdown: "cable-rope-pushdown",
  overhead_tricep_ext: "cable-rope-overhead-tricep-extension",
  plank: "front-plank-on-elbows",
  hanging_leg_raise: "hanging-leg-raise",
  cable_crunch: "kneeling-cable-crunch",
  // The closest demos for moves the project does not have by name
  chair_stand: "bodyweight-box-squat",
  db_rdl: "dumbbell-stiff-leg-deadlift",
  goblet_squat: "dumbbell-goblet-squat",
  glute_bridge: "glute-bridge",
  db_standing_press: "standing-dumbbell-overhead-press",
};

export const demoUrl = (slug, isWoman) =>
  DEMOS[slug] ? `${SITE}#${DEMOS[slug]}/${isWoman ? "female" : "male"}` : null;
