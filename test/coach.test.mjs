import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeReadinessTheme,
  computeConsistencyScore,
  evaluateBusyWeekPlan,
  detectDeloadSignal,
  computeRecompCoach,
  buildMonthlyWrapped,
  computeSignals,
  computeFitness,
  buildWeeklyReview,
  computeTodayPlan,
  dailyHabits,
} from "../src/lib/coach.js";

test("dailyHabits: follows the person's weight", () => {
  const labels = (kg) => dailyHabits(kg).map((h) => h.label);
  assert.deepEqual(labels(81.8), ["Protein 140g+", "Water 3L+", "Sleep 7h+"]);
  assert.deepEqual(labels(60).slice(0, 2), ["Protein 100g+", "Water 2L+"]);
  assert.deepEqual(labels(null).slice(0, 2), [
    "Protein at each meal",
    "Water 2L+",
  ]);
});

const NOW = new Date(2026, 11, 26, 12, 0, 0);
const wellnessDays = (values, field) =>
  values.map((v, i) => ({
    wellness_date: `2026-12-${String(26 - i).padStart(2, "0")}`,
    [field]: v,
  }));
const byKey = (signals) => Object.fromEntries(signals.map((s) => [s.key, s]));

test("computeFitness: explains fitness against fatigue in plain words", () => {
  const now = new Date(2026, 11, 26, 9);
  const rows = [
    { wellness_date: "2026-12-26", ctl: 30, atl: 65 },
    { wellness_date: "2026-11-28", ctl: 24, atl: 24 },
  ];
  const fitness = computeFitness(rows, now);
  assert.equal(fitness.label, "Overloaded");
  assert.equal(fitness.change, 6);
  // Intervals.icu calls a form of -26 the optimal training zone
  const building = [{ wellness_date: "2026-12-26", ctl: 10, atl: 36 }];
  assert.equal(computeFitness(building, now).label, "Building");
  assert.equal(computeFitness([], now), null);
  assert.equal(computeFitness(rows.slice(1), now), null);
});

test("computeFitness: fades to today's values as Intervals.icu does", () => {
  const rows = [{ wellness_date: "2026-12-26", ctl: 10.4, atl: 35.5 }];
  const today = computeFitness(rows, new Date(2026, 11, 27, 9));
  assert.equal(today.fitness, 10);
  assert.equal(today.fatigue, 31);
});

test("buildWeeklyReview: compares the same days of both weeks", () => {
  const gym = (day, minutes = 60) => ({
    started_at: new Date(2026, 11, day, 12).toISOString(),
    duration_sec: minutes * 60,
  });
  const telemetry = [21, 22, 23].map((d) => ({
    wellness_date: `2026-12-${d}`,
    sleep_total_min: 400,
  }));
  const review = buildWeeklyReview({
    workoutSessions: [gym(21), gym(22), gym(14), gym(18)],
    telemetry,
    now: new Date(2026, 11, 23, 20),
  });
  assert.equal(review.title, "Your week so far");
  assert.equal(review.stats[0].value, "2");
  assert.equal(review.stats[0].change, 1);
  assert.match(review.focus, /30 min earlier/);

  const monday = buildWeeklyReview({
    workoutSessions: [gym(21), gym(22), gym(24)],
    now: new Date(2026, 11, 28, 8),
  });
  assert.equal(monday.title, "Last week");
  assert.match(monday.win, /gym target with 3/);
  assert.equal(buildWeeklyReview({}), null);
});

test("computeSignals: compares today with the user's own normal", () => {
  const { rhr } = byKey(
    computeSignals({
      telemetry: wellnessDays([57, 53, 50, 50, 50, 54, 52], "resting_hr"),
      now: NOW,
    }),
  );
  assert.equal(rhr.status, "watch");
  assert.equal(rhr.isToday, true);
  assert.match(rhr.text, /6 above your normal/);
});

test("computeSignals: does not judge without history or show old readings", () => {
  const fewDays = computeSignals({
    telemetry: wellnessDays([57, 53], "resting_hr"),
    now: NOW,
  });
  assert.equal(byKey(fewDays).rhr.status, "learning");
  const old = computeSignals({
    telemetry: [{ wellness_date: "2026-12-20", resting_hr: 50 }],
    now: NOW,
  });
  assert.deepEqual(old, []);
});

test("computeSignals: flags a jump in weekly training, ignoring bike hops", () => {
  const at = (daysAgo, minutes, extra = {}) => ({
    started_at: new Date(NOW.getTime() - daysAgo * 86400000).toISOString(),
    duration_sec: minutes * 60,
    ...extra,
  });
  const hop = { activity_type: "cycling", source: "zepp" };
  const { training } = byKey(
    computeSignals({
      workoutSessions: [
        at(1, 120),
        at(3, 120),
        at(9, 60),
        at(16, 60),
        at(22, 60),
      ],
      activities: [at(2, 4, hop)],
      now: NOW,
    }),
  );
  assert.equal(training.value, "4h 0m");
  assert.equal(training.status, "watch");
});

test("computeTodayPlan: picks one action from recovery and remaining targets", () => {
  const goal = (activity_type, target_value, period = "weekly") => ({
    activity_type,
    target_value,
    period,
    metric: "sessions",
    status: "active",
  });
  const base = {
    readiness: { mode: "optimal", prescription: "Go light." },
    goals: [
      goal("gym", 3),
      goal("badminton", 1),
      goal("trekking", 1, "monthly"),
    ],
    monthSummary: { counts: {} },
    nextRoutine: { title: "Upper A" },
    now: NOW,
  };
  const plan = (gym, badminton, extra) =>
    computeTodayPlan({
      ...base,
      weekSummary: { counts: { gym, badminton } },
      ...extra,
    });
  assert.equal(plan(2, 1).title, "Do Upper A today");
  assert.equal(plan(3, 0).kind, "badminton");
  assert.equal(plan(3, 1).kind, "trekking");
  assert.equal(plan(3, 1, { signals: [{ status: "watch" }] }).kind, "rest");
  assert.equal(plan(3, 1, { goals: [] }).kind, "free");
  assert.equal(plan(0, 0, { trainedToday: true }).kind, "done");
  assert.equal(
    plan(0, 0, { readiness: { mode: "recover", prescription: "Go light." } })
      .kind,
    "rest",
  );
});

test("computeReadinessTheme: two off signals mean an easier day", () => {
  const watch = { status: "watch" };
  const weekSummary = { counts: { gym: 1 } };
  assert.equal(
    computeReadinessTheme({ signals: [watch, watch], weekSummary }).mode,
    "recover",
  );
  assert.equal(
    computeReadinessTheme({ signals: [watch], weekSummary }).mode,
    "optimal",
  );
});

test("computeReadinessTheme: returns recover on low sleep, peak on high sleep", () => {
  const low = computeReadinessTheme({
    latestTelemetry: { sleep_score: 58 },
    recentActivities: [],
    workoutSessions: [],
  });
  assert.equal(low.mode, "recover");

  const high = computeReadinessTheme({
    latestTelemetry: { sleep_score: 88 },
    recentActivities: [],
    workoutSessions: [],
  });
  assert.equal(high.mode, "peak");
});

test("computeReadinessTheme: ignores telemetry older than 36 hours", () => {
  const recorded_at = new Date(Date.now() - 5 * 86400000).toISOString();
  const res = computeReadinessTheme({
    latestTelemetry: { sleep_score: 40, recorded_at },
  });
  assert.notEqual(res.mode, "recover");
  assert.equal(res.metricsUsed.sleepScore, null);
});

test("computeConsistencyScore: walks do not count toward the weekly target", () => {
  const now = new Date(2026, 11, 26, 12, 0, 0);
  const walks = [21, 22, 23, 24].map((d) => ({
    activity_type: "walking",
    started_at: new Date(2026, 11, d, 9).toISOString(),
  }));
  assert.equal(
    computeConsistencyScore({ activities: walks, now }).scorePct,
    null,
  );
  const ride = {
    activity_type: "cycling",
    started_at: new Date(2026, 11, 25, 9).toISOString(),
  };
  assert.equal(
    computeConsistencyScore({ activities: [...walks, ride], now }).hitWeeks,
    0,
  );
});

test("computeRecompCoach: a weigh-in after two scans keeps the recomp trend", () => {
  const coach = computeRecompCoach({
    scans: [
      {
        measured_at: "2026-11-24T10:00:00Z",
        weight_kg: 82.4,
        body_fat_pct: 23.5,
        skeletal_muscle_kg: 35.8,
        bmr_kcal: 1739,
      },
      {
        measured_at: "2026-12-24T10:00:00Z",
        weight_kg: 81.8,
        body_fat_pct: 22.5,
        skeletal_muscle_kg: 35.9,
        bmr_kcal: 1739,
      },
      { measured_at: "2026-12-26T10:00:00Z", weight_kg: 81.2 },
    ],
  });
  assert.equal(coach.status, "recomping");
  assert.equal(coach.nutrition.bmr, 1739);
  assert.ok(coach.projectedDate);
});

test("computeConsistencyScore: scores only active weeks since first workout", () => {
  const now = new Date(2026, 11, 26, 12, 0, 0); // Sat Dec 26
  const sessions = [
    { started_at: new Date(2026, 11, 21, 9, 0).toISOString() }, // this week (1)
    { started_at: new Date(2026, 11, 23, 9, 0).toISOString() }, // this week (2)
    { started_at: new Date(2026, 11, 25, 9, 0).toISOString() }, // this week (3 - hit!)
  ];
  const score = computeConsistencyScore({
    workoutSessions: sessions,
    activities: [],
    weeklyTarget: 3,
    now,
  });
  assert.equal(score.trackedWeeks, 1);
  assert.equal(score.hitWeeks, 1);
  assert.equal(score.scorePct, 100);
});

test("evaluateBusyWeekPlan: triggers late week when 2+ lifts remain", () => {
  const fri = new Date(2026, 11, 25, 10, 0, 0); // Friday
  const plan = evaluateBusyWeekPlan({
    weekSummary: { counts: { gym: 1 } },
    gymGoalTarget: 3,
    routines: [{ slug: "full_body", title: "Full Body Express" }],
    now: fri,
  });
  assert.ok(plan);
  assert.equal(plan.suggestedRoutine.slug, "full_body");

  const mon = new Date(2026, 11, 21, 10, 0, 0);
  assert.equal(
    evaluateBusyWeekPlan({
      weekSummary: { counts: { gym: 0 } },
      gymGoalTarget: 3,
      routines: [{ slug: "full_body" }],
      now: mon,
    }),
    null,
  );
});

test("detectDeloadSignal: flags 3 consecutive 1RM drops >= 3%", () => {
  const sets = [
    {
      exercise_slug: "bench_press",
      weight_kg: 100,
      reps: 1,
      is_warmup: false,
      completed_at: "2026-12-01T10:00:00Z",
    },
    {
      exercise_slug: "bench_press",
      weight_kg: 97,
      reps: 1,
      is_warmup: false,
      completed_at: "2026-12-08T10:00:00Z",
    },
    {
      exercise_slug: "bench_press",
      weight_kg: 94,
      reps: 1,
      is_warmup: false,
      completed_at: "2026-12-15T10:00:00Z",
    },
  ];
  const res = detectDeloadSignal(sets);
  assert.equal(res.needed, true);
  assert.equal(res.slug, "bench_press");
});

test("computeRecompCoach & buildMonthlyWrapped: computes protein, projection, and recap", () => {
  const coach = computeRecompCoach({
    scans: [
      {
        measured_at: "2026-11-24T10:00:00Z",
        weight_kg: 82.4,
        body_fat_pct: 23.5,
        skeletal_muscle_kg: 35.8,
        bmr_kcal: 1739,
      },
      {
        measured_at: "2026-12-24T10:00:00Z",
        weight_kg: 81.8,
        body_fat_pct: 22.5,
        skeletal_muscle_kg: 35.9,
        bmr_kcal: 1739,
      },
    ],
    targetBfPct: 17.5,
  });
  assert.equal(coach.status, "recomping");
  assert.ok(coach.projectedDate);
  assert.equal(coach.nutrition.proteinMinG, Math.round(81.8 * 1.6));

  const wrap = buildMonthlyWrapped({
    workoutSessions: [
      {
        started_at: "2026-12-10T10:00:00Z",
        duration_sec: 3600,
        total_volume_kg: 5000,
      },
    ],
    activities: [
      {
        activity_type: "trekking",
        started_at: "2026-12-14T06:00:00Z",
        duration_sec: 7200,
        elevation_gain_m: 620,
        distance_km: 11.4,
      },
    ],
    exerciseRecords: [{ name: "Bench Press", est1RM: 85 }],
    targetMonth: new Date(2026, 11, 26),
  });
  assert.equal(wrap.gymCount, 1);
  assert.equal(wrap.trekCount, 1);
  assert.equal(wrap.totalElevM, 620);
  assert.equal(wrap.totalMinutes, 180);
});
