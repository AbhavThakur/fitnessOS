import { test } from "node:test";
import assert from "node:assert/strict";
import { shareSummary } from "../src/lib/share.js";

const now = new Date(2026, 11, 27, 18, 0);
const at = (month, day) => new Date(2026, month, day, 9, 0).toISOString();
const activities = [
  {
    activity_type: "walking",
    started_at: at(11, 26),
    duration_sec: 1800,
    distance_km: 2.4,
  },
  {
    activity_type: "cycling",
    source: "zepp",
    started_at: at(11, 26),
    duration_sec: 200,
  },
  { activity_type: "badminton", started_at: at(2, 3), duration_sec: 3600 },
];

test("shareSummary: counts walks and leaves out tiny watch recordings", () => {
  const s = shareSummary({
    period: "week",
    now,
    activities,
    workoutSessions: [{ started_at: at(11, 22), duration_sec: 2700 }],
  });
  assert.equal(s.title, "My week");
  assert.equal(s.walks, 1);
  assert.equal(s.workouts, 1);
  assert.equal(s.days, 2);
  assert.equal(s.totalDays, 7);
  assert.equal(s.minutes, 75);
  assert.equal(s.km, 2);
  assert.deepEqual(
    s.sports.map((x) => x.type),
    ["gym", "walking"],
  );
});

test("shareSummary: a year holds the older entries, and an empty time has no card", () => {
  const year = shareSummary({ period: "year", now, activities });
  assert.equal(year.title, "My 2026");
  assert.equal(year.minutes, 90);
  assert.equal(shareSummary({ period: "week", now }), null);
});

test("shareSummary: the person's first name, the days of the week and the longest session", () => {
  const s = shareSummary({
    period: "week",
    now,
    activities,
    name: "  Abhav Thakur ",
    streak: 2,
    workoutSessions: [{ started_at: at(11, 22), duration_sec: 2700 }],
  });
  assert.equal(s.title, "Abhav's week");
  assert.equal(s.streak, 2);
  assert.deepEqual(
    s.week.map((d) => d.moved),
    [false, true, false, false, false, true, false],
  );
  assert.equal(s.longest.minutes, 45);
  assert.equal(shareSummary({ period: "year", now, activities }).week, null);
});
