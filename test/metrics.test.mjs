import { test } from "node:test";
import assert from "node:assert/strict";
import {
  startOfLocalWeek,
  getCurrentWeekRange,
  getCurrentMonthRange,
  estimate1RM,
  computeSessionTotals,
  suggestNextTarget,
  computeExerciseRecords,
  computeExerciseHistory,
  summarizeWindow,
  evaluateGoal,
  computeBodyCompDeltas,
  buildWeekActivityGrid,
  pickNextRoutine,
  calculatePlates,
  isTrainingActivity,
  dropLoggedWatchGym,
  compareToUsual,
  findWatchGym,
  getIntervalsId,
  groupEntriesByWeek,
  buildMonthCalendar,
  weeklyMinutesBySport,
  summarizeEffort,
} from "../src/lib/metrics.js";

test("log views: weeks, calendar and sport totals keep tiny rides apart", () => {
  const entry = (day, type, minutes) => {
    const raw = {
      activity_type: type,
      source: "zepp",
      started_at: new Date(2026, 11, day, 18).toISOString(),
      duration_sec: minutes * 60,
    };
    return { ...raw, id: `${day}${type}`, kind: "activity", type, raw };
  };
  const entries = [
    entry(26, "badminton", 80),
    entry(24, "cycling", 4),
    entry(18, "badminton", 60),
    entry(2, "badminton", 60),
  ];
  const now = new Date(2026, 11, 26, 20);

  const weeks = groupEntriesByWeek(entries, { now });
  assert.deepEqual(
    weeks.map((w) => [w.main.length, w.minor.length, w.minutes]),
    [
      [1, 1, 80],
      [1, 0, 60],
      [1, 0, 60],
    ],
  );
  assert.deepEqual(
    weeks.slice(0, 2).map((w) => w.label),
    ["This week", "Last week"],
  );
  assert.equal(
    groupEntriesByWeek(entries, { now, foldMinor: false })[0].minor.length,
    0,
  );

  const days = buildMonthCalendar(entries, now, { now });
  assert.equal(days.length, 35);
  assert.equal(days[0].dayNum, 30);
  assert.equal(days[0].inMonth, false);
  const today = days.find((d) => d.isToday);
  assert.deepEqual([today.minutes, today.types], [80, ["badminton"]]);
  assert.deepEqual(days.find((d) => d.inMonth && d.dayNum === 24).types, []);

  const { rows, types } = weeklyMinutesBySport(entries, { now });
  assert.equal(rows.length, 8);
  assert.equal(rows.at(-1).badminton, 80);
  assert.deepEqual(types, ["badminton"]);
});

const match = (id, day, minutes, avgHr) => ({
  id,
  activity_type: "badminton",
  source: "zepp",
  started_at: new Date(2026, 11, day, 18).toISOString(),
  duration_sec: minutes * 60,
  avg_hr: avgHr,
});

test("compareToUsual: uses only earlier sessions of the same sport", () => {
  const past = [match("a", 10, 60, 140), match("b", 12, 60, 140)];
  const today = match("t", 20, 80, 150);
  const later = match("z", 24, 60, 140);
  assert.equal(compareToUsual(today, [...past, later, today]), null);

  const usual = compareToUsual(today, [
    ...past,
    match("c", 14, 60, 140),
    today,
  ]);
  assert.equal(usual.count, 3);
  assert.equal(
    usual.text,
    "20 min longer than usual, with heart rate 10 bpm higher.",
  );
});

test("summarizeEffort: groups seven watch zones into three levels", () => {
  assert.equal(summarizeEffort([]), null);
  const zones = [120, 135, 145, 155, 165, 175, 190].map((high, i, all) => ({
    zone: i + 1,
    low: i === 0 ? null : all[i - 1] + 1,
    high,
    sec: 600,
  }));
  const { levels } = summarizeEffort(zones);
  assert.deepEqual(
    levels.map((l) => [l.label, l.range, l.sec]),
    [
      ["Easy", "up to 135 bpm", 1200],
      ["Moderate", "136–155 bpm", 1200],
      ["Hard", "156 bpm and above", 1800],
    ],
  );
});

test("getIntervalsId & findWatchGym: link rows to their watch recording", () => {
  assert.equal(getIntervalsId({ external_id: "icu_i55" }), "i55");
  assert.equal(getIntervalsId({ external_id: null }), null);
  const gym = { ...match("g", 20, 50, 120), activity_type: "gym" };
  const log = { started_at: new Date(2026, 11, 20, 19).toISOString() };
  assert.equal(findWatchGym(log, [match("b", 20, 60, 140), gym]).id, "g");
  assert.equal(findWatchGym(log, []), null);
});

test("isTrainingActivity: ignores walks and short watch rides, keeps manual entries", () => {
  const ride = { activity_type: "cycling", source: "zepp", duration_sec: 240 };
  assert.equal(isTrainingActivity(ride), false);
  assert.equal(isTrainingActivity({ ...ride, duration_sec: 1800 }), true);
  assert.equal(isTrainingActivity({ ...ride, source: "manual" }), true);
  assert.equal(
    isTrainingActivity({ activity_type: "walking", source: "manual" }),
    false,
  );
});

test("dropLoggedWatchGym: one gym visit is not counted twice", () => {
  const watchGym = (day) => ({
    activity_type: "gym",
    source: "zepp",
    started_at: new Date(2026, 11, day, 13).toISOString(),
  });
  const logged = [{ started_at: new Date(2026, 11, 24, 13, 5).toISOString() }];
  const kept = dropLoggedWatchGym([watchGym(23), watchGym(24)], logged);
  assert.equal(kept.length, 1);
  assert.equal(new Date(kept[0].started_at).getDate(), 23);
});

test("startOfLocalWeek: respects Monday start across weekend", () => {
  // Sunday 2026-12-27 -> Monday 2026-12-21
  const sun = new Date(2026, 11, 27, 15, 0, 0);
  const monStart = startOfLocalWeek(sun, "monday");
  assert.equal(monStart.getFullYear(), 2026);
  assert.equal(monStart.getMonth(), 11);
  assert.equal(monStart.getDate(), 21);

  const sunStart = startOfLocalWeek(sun, "sunday");
  assert.equal(sunStart.getDate(), 27);
});

test("estimate1RM & computeSessionTotals: excludes warmup sets from volume", () => {
  assert.equal(estimate1RM(100, 1), 100);
  assert.equal(estimate1RM(80, 10), 106.7);
  assert.equal(estimate1RM(0, 10), 0);

  const totals = computeSessionTotals([
    { weight_kg: 40, reps: 10, is_warmup: true, completed: true },
    { weight_kg: 80, reps: 8, is_warmup: false, completed: true },
    { weight_kg: 80, reps: 8, is_warmup: false, completed: false },
  ]);
  assert.equal(totals.totalSets, 2);
  assert.equal(totals.workingSets, 1);
  assert.equal(totals.totalVolumeKg, 640);
});

test("suggestNextTarget: double progression increases weight when all sets hit target", () => {
  const ready = suggestNextTarget(
    [
      { weight_kg: 60, reps: 8, is_warmup: false },
      { weight_kg: 60, reps: 8, is_warmup: false },
      { weight_kg: 60, reps: 9, is_warmup: false },
    ],
    8,
    2.5,
  );
  assert.equal(ready.action, "increase_weight");
  assert.equal(ready.weight_kg, 62.5);

  const climbReps = suggestNextTarget(
    [
      { weight_kg: 60, reps: 8, is_warmup: false },
      { weight_kg: 60, reps: 6, is_warmup: false },
    ],
    8,
    2.5,
  );
  assert.equal(climbReps.action, "increase_reps");
  assert.equal(climbReps.weight_kg, 60);
  assert.equal(climbReps.reps, 8);
});

test("summarizeWindow: counts only sessions inside current week/month", () => {
  const now = new Date(2026, 11, 26, 12, 0, 0); // Saturday Dec 26, 2026
  const week = getCurrentWeekRange(now, "monday");
  const month = getCurrentMonthRange(now);

  const workouts = [
    {
      started_at: new Date(2026, 11, 22, 9, 0).toISOString(),
      duration_sec: 3600,
      total_volume_kg: 4500,
    }, // this week
    {
      started_at: new Date(2026, 11, 10, 9, 0).toISOString(),
      duration_sec: 3600,
      total_volume_kg: 5000,
    }, // earlier this month
    {
      started_at: new Date(2026, 10, 20, 9, 0).toISOString(),
      duration_sec: 3600,
      total_volume_kg: 5000,
    }, // last month
  ];
  const activities = [
    {
      activity_type: "badminton",
      started_at: new Date(2026, 11, 24, 18, 0).toISOString(),
      duration_sec: 3600,
    },
    {
      activity_type: "trekking",
      started_at: new Date(2026, 11, 12, 6, 0).toISOString(),
      duration_sec: 14400,
      distance_km: 12.5,
      elevation_gain_m: 680,
    },
  ];

  const wSum = summarizeWindow({
    workoutSessions: workouts,
    activities,
    ...week,
  });
  assert.equal(wSum.counts.gym, 1);
  assert.equal(wSum.counts.badminton, 1);
  assert.equal(wSum.counts.trekking || 0, 0);
  assert.equal(wSum.gymVolumeKg, 4500);

  const mSum = summarizeWindow({
    workoutSessions: workouts,
    activities,
    ...month,
  });
  assert.equal(mSum.counts.gym, 2);
  assert.equal(mSum.counts.trekking, 1);
  assert.equal(mSum.elevationByType.trekking, 680);
});

test("evaluateGoal: handles lower-is-better body comp & monthly frequency & strength", () => {
  const weekSummary = {
    counts: { gym: 2, badminton: 1 },
    distanceByType: {},
    elevationByType: {},
    minutesByType: {},
  };
  const monthSummary = {
    counts: { trekking: 1 },
    distanceByType: {},
    elevationByType: { trekking: 650 },
    minutesByType: {},
  };
  const latestBodyScan = {
    body_fat_pct: 20.0,
    skeletal_muscle_kg: 36.2,
    visceral_fat: 7,
  };
  const exerciseRecords = [{ slug: "bench_press", est1RM: 95 }];

  const bfGoal = evaluateGoal(
    {
      category: "body_comp",
      metric: "body_fat_pct",
      direction: "at_most",
      baseline_value: 22.5,
      target_value: 17.5,
      period: "target_date",
    },
    { weekSummary, monthSummary, latestBodyScan, exerciseRecords },
  );
  assert.equal(bfGoal.pct, 50);
  assert.equal(bfGoal.met, false);

  const trekGoal = evaluateGoal(
    {
      category: "activity",
      activity_type: "trekking",
      metric: "sessions",
      direction: "at_least",
      target_value: 1,
      period: "monthly",
    },
    { weekSummary, monthSummary, latestBodyScan, exerciseRecords },
  );
  assert.equal(trekGoal.met, true);
  assert.equal(trekGoal.pct, 100);

  const liftGoal = evaluateGoal(
    {
      category: "strength",
      metric: "bench_press",
      direction: "at_least",
      target_value: 100,
      period: "target_date",
    },
    { weekSummary, monthSummary, latestBodyScan, exerciseRecords },
  );
  assert.equal(liftGoal.pct, 95);
});

test("computeExerciseHistory: keys sessions by local date", () => {
  const sets = [
    {
      exercise_slug: "bench_press",
      weight_kg: 80,
      reps: 8,
      completed_at: new Date(2026, 11, 26, 0, 30).toISOString(),
    },
  ];
  assert.equal(
    computeExerciseHistory(sets, "bench_press")[0].date,
    "2026-12-26",
  );
});

test("timed sets do not create 1RM records or volume", () => {
  const plank = {
    exercise_slug: "plank",
    weight_kg: 10,
    reps: 60,
    duration_sec: 60,
    completed_at: "2026-12-26T10:00:00Z",
  };
  assert.deepEqual(computeExerciseRecords([plank]), []);
  assert.equal(computeSessionTotals([plank]).totalVolumeKg, 0);
  assert.equal(computeSessionTotals([plank]).workingSets, 1);
});

test("computeBodyCompDeltas: a weigh-in keeps body comp from the last full scan", () => {
  const { latest, deltas } = computeBodyCompDeltas([
    {
      measured_at: "2026-11-24T10:00:00Z",
      weight_kg: 82.4,
      body_fat_pct: 23.5,
    },
    {
      measured_at: "2026-12-24T10:00:00Z",
      weight_kg: 81.8,
      body_fat_pct: 22.5,
    },
    {
      measured_at: "2026-12-26T10:00:00Z",
      weight_kg: 81.2,
      body_fat_pct: null,
    },
  ]);
  assert.equal(latest.weight_kg, 81.2);
  assert.equal(latest.body_fat_pct, 22.5);
  assert.equal(deltas.weight_kg, -0.6);
  assert.equal(deltas.body_fat_pct, -1);
});

test("buildWeekActivityGrid: includes badminton and trekking, not only gym/run", () => {
  const now = new Date(2026, 11, 26, 12, 0, 0);
  const grid = buildWeekActivityGrid({
    now,
    workoutSessions: [],
    activities: [
      {
        activity_type: "badminton",
        started_at: new Date(2026, 11, 24, 19, 0).toISOString(),
        duration_sec: 3600,
      },
      {
        activity_type: "trekking",
        started_at: new Date(2026, 11, 26, 6, 0).toISOString(),
        duration_sec: 10800,
      },
    ],
  });
  assert.equal(grid.length, 7);
  assert.ok(grid.some((d) => d.types.includes("badminton")));
  assert.ok(grid.some((d) => d.types.includes("trekking")));
});

test("computeBodyCompDeltas, computeExerciseRecords, pickNextRoutine, calculatePlates", () => {
  const comp = computeBodyCompDeltas([
    {
      measured_at: "2026-12-24T10:00:00Z",
      weight_kg: 81.8,
      body_fat_pct: 22.5,
      skeletal_muscle_kg: 35.9,
      visceral_fat: 8,
    },
    {
      measured_at: "2027-01-24T10:00:00Z",
      weight_kg: 80.5,
      body_fat_pct: 20.8,
      skeletal_muscle_kg: 36.1,
      visceral_fat: 7,
    },
  ]);
  assert.equal(comp.deltas.weight_kg, -1.3);
  assert.equal(comp.deltas.body_fat_pct, -1.7);
  assert.equal(comp.deltas.skeletal_muscle_kg, 0.2);

  const sets = [
    {
      exercise_slug: "bench_press",
      exercise_name: "Bench",
      weight_kg: 80,
      reps: 8,
      is_warmup: false,
      completed_at: "2026-12-20T10:00:00Z",
    },
    {
      exercise_slug: "bench_press",
      exercise_name: "Bench",
      weight_kg: 85,
      reps: 6,
      is_warmup: false,
      completed_at: "2026-12-26T10:00:00Z",
    },
    {
      exercise_slug: "bench_press",
      exercise_name: "Bench",
      weight_kg: 120,
      reps: 1,
      is_warmup: true,
      completed_at: "2026-12-26T10:00:00Z",
    },
  ];
  const recs = computeExerciseRecords(sets);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].weight_kg, 85);
  assert.equal(computeExerciseHistory(sets, "bench_press").length, 2);

  const routines = [
    { id: "1", slug: "upper_a", title: "Upper A", sort_order: 0 },
    { id: "2", slug: "lower_a", title: "Lower A", sort_order: 1 },
  ];
  assert.equal(
    pickNextRoutine(routines, [
      { routine_id: "1", title: "Upper A", started_at: "2026-12-25T10:00:00Z" },
    ]).id,
    "2",
  );

  const plates = calculatePlates(82.5, 20);
  assert.equal(plates.perSide, 31.25);
  assert.deepEqual(plates.breakdown, [25, 5, 1.25]);
  assert.equal(plates.remainder, 0);
});
