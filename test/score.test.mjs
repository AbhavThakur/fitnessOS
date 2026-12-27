import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeScore,
  scoreBand,
  scoreChange,
  scoreHistory,
} from "../src/lib/score.js";
import { buildTrend, countWeekStreak } from "../src/lib/trends.js";

const now = new Date(2026, 11, 27, 11);
const key = (day) => `2026-12-${String(day).padStart(2, "0")}`;
const nights = (from, to, values = {}) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    wellness_date: key(to - i),
    recorded_at: new Date(2026, 11, to - i, 7).toISOString(),
    sleep_total_min: 450,
    resting_hr: 52,
    ...values,
  }));
const match = (day, hour = 18, extra = {}) => ({
  activity_type: "badminton",
  started_at: new Date(2026, 11, day, hour).toISOString(),
  duration_sec: 3600,
  ...extra,
});

test("computeScore: good sleep and a normal pulse score high", () => {
  const { score } = computeScore({ telemetry: nights(1, 27), now });
  assert.equal(score, 95);
  assert.equal(scoreBand(score).key, "ready");
});

test("computeScore: no body data means no score", () => {
  assert.equal(computeScore({ now }).score, null);
  assert.equal(
    computeScore({ activities: [match(1), match(10), match(20)], now }).score,
    null,
  );
  assert.equal(computeScore({ telemetry: nights(1, 20), now }).score, null);
});

test("computeScore: stays in the easy band whenever the plan says recover", () => {
  const { score } = computeScore({
    telemetry: nights(1, 27),
    activities: [match(26, 18, { peak_hr: 180 })],
    now,
  });
  assert.equal(score, 56);
  assert.equal(scoreBand(score).key, "easy");
});

test("computeScore: a night without data counts as a usual night", () => {
  const [today, ...earlier] = nights(1, 27);
  const older = earlier.map((n) =>
    n.wellness_date === key(26) ? { ...n, sleep_total_min: null } : n,
  );
  const missing = { ...today, sleep_total_min: null };
  const { score, signals } = computeScore({
    telemetry: [missing, ...older],
    now,
  });
  assert.equal(
    signals.some((s) => s.key === "sleep"),
    false,
  );
  assert.equal(score, 95);
});

test("computeScore: training today does not lower today's score", () => {
  const { score } = computeScore({
    telemetry: nights(1, 27),
    workoutSessions: [match(27, 9)],
    now,
  });
  assert.equal(score, 95);
});

test("computeScore: a past day ignores what happened later", () => {
  const { score } = computeScore({
    telemetry: [
      ...nights(26, 27, { sleep_total_min: 200, resting_hr: 70 }),
      ...nights(1, 25),
    ],
    activities: [match(26, 18, { peak_hr: 190 })],
    date: new Date(2026, 11, 25),
    now,
  });
  assert.equal(score, 95);
});

test("scoreHistory and scoreChange: compare a day with the week before it", () => {
  const history = scoreHistory({ telemetry: nights(10, 27), days: 30, now });
  assert.equal(history.length, 30);
  assert.equal(history.at(-1).date, key(27));
  assert.equal(history[0].value, null);
  const values = [70, 70, 70, 80].map((value, i) => ({
    date: key(20 + i),
    value,
  }));
  assert.equal(scoreChange(values, key(23)), 10);
  assert.equal(scoreChange(values, key(21)), null);
  assert.equal(scoreChange(values, "2026-01-01"), null);
});

test("buildTrend: gaps stay gaps, rest days are zero after tracking starts", () => {
  const sleep = buildTrend({
    metric: "sleep",
    days: 7,
    telemetry: nights(24, 27),
    now,
  });
  assert.equal(sleep.points.length, 7);
  assert.equal(sleep.recorded, 4);
  assert.equal(sleep.points[0].value, null);
  assert.equal(sleep.summary, 450);
  assert.equal(sleep.change, null);

  const training = buildTrend({
    metric: "training",
    days: 7,
    activities: [match(10), match(22), match(25)],
    now,
  });
  assert.equal(training.points.at(-1).value, 0);
  assert.equal(training.summary, 120);
  assert.equal(training.change, 120);
});

test("countWeekStreak: an unfinished week neither counts nor breaks the run", () => {
  const week = (hit, tracked = true) => ({ hit, tracked });
  assert.equal(countWeekStreak([week(false), week(true), week(true)]), 2);
  assert.equal(countWeekStreak([week(true), week(true), week(false)]), 2);
  assert.equal(countWeekStreak([week(true), week(false), week(false)]), 0);
  assert.equal(countWeekStreak([week(false, false), week(true)]), 1);
  assert.equal(countWeekStreak([]), 0);
});
