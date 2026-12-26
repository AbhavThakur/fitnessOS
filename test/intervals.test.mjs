import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mapIntervalsType,
  mapIntervalsActivity,
  mapIntervalsDetail,
  mapIntervalsWellness,
} from "../supabase/functions/_shared/intervals.ts";

test("mapIntervalsDetail: shrinks the heart rate stream and labels zones", () => {
  const seconds = Array.from({ length: 3600 }, (_, i) => i);
  const detail = mapIntervalsDetail(
    {
      icu_training_load: 72,
      icu_hrr: { hrr: 31 },
      icu_hr_zones: [130, 150, 190],
      icu_hr_zone_times: [600, 1200, 1800],
    },
    [
      { type: "time", data: seconds },
      { type: "heartrate", data: seconds.map((s) => (s < 60 ? null : 140)) },
    ],
    null,
  );
  assert.equal(detail.training_load, 72);
  assert.equal(detail.hr_drop, 31);
  assert.equal(detail.avg_speed_kmh, null);
  assert.ok(detail.heart_rate.length <= 120);
  assert.ok(detail.heart_rate.every((p) => p.bpm === 140));
  assert.deepEqual(detail.zones[1], {
    zone: 2,
    low: 131,
    high: 150,
    sec: 1200,
  });
  assert.deepEqual(detail.route, []);
});

test("mapIntervalsDetail: copes with an activity that has no heart rate", () => {
  const detail = mapIntervalsDetail({}, null, { latlngs: [[1, 2], null] });
  assert.deepEqual(detail.heart_rate, []);
  assert.deepEqual(detail.zones, []);
  assert.deepEqual(detail.route, [{ lat: 1, lon: 2 }]);
});

test("mapIntervalsType: maps hikes, walks, badminton, runs, and skips strength by default", () => {
  assert.equal(mapIntervalsType("Hike"), "trekking");
  assert.equal(mapIntervalsType("Walk"), "walking");
  assert.equal(mapIntervalsType("Badminton"), "badminton");
  assert.equal(mapIntervalsType("TrailRun"), "running");
  assert.equal(mapIntervalsType("WeightTraining"), "skip_strength");
});

test("mapIntervalsActivity: maps Zepp activity fields cleanly and skips blank stubs", () => {
  assert.equal(
    mapIntervalsActivity(
      { id: "abc", type: "Hike", moving_time: 0, distance: 0 },
      "u1",
    ),
    null,
  );
  assert.equal(
    mapIntervalsActivity(
      { id: "abc", type: "WeightTraining", moving_time: 1800 },
      "u1",
    ),
    null,
  );

  const row = mapIntervalsActivity(
    {
      id: "i55123",
      name: "Kalsubai Trek",
      type: "Hike",
      start_date_local: "2026-12-20T06:00:00",
      moving_time: 10800,
      distance: 13250,
      total_elevation_gain: 840.2,
      average_heartrate: 136.4,
      max_heartrate: 169,
      calories: 1120,
      source: "ZEPP",
    },
    "u1",
  );
  assert.equal(row.activity_type, "trekking");
  assert.equal(row.distance_km, 13.25);
  assert.equal(row.elevation_gain_m, 840);
  assert.equal(row.avg_hr, 136);
  assert.equal(row.peak_hr, 169);
  assert.equal(row.calories, 1120);
  assert.equal(row.source, "zepp");
  assert.equal(row.external_id, "icu_i55123");
});

test("mapIntervalsActivity: imports gym as gym and short hikes as walks", () => {
  const gym = mapIntervalsActivity(
    { id: "g", type: "WeightTraining", moving_time: 3840 },
    "u1",
    { includeStrength: true },
  );
  assert.equal(gym.activity_type, "gym");
  const hike = mapIntervalsActivity(
    { id: "h", type: "Hike", moving_time: 1020, distance: 580 },
    "u1",
  );
  assert.equal(hike.activity_type, "walking");
});

test("mapIntervalsWellness: converts sleepSecs to minutes and skips empty days", () => {
  assert.equal(mapIntervalsWellness({ id: "2026-12-25" }, "u1"), null);
  const w = mapIntervalsWellness(
    {
      id: "2026-12-26",
      restingHR: 54,
      hrv: 64.26,
      sleepSecs: 27600,
      sleepScore: 84,
      steps: 7850,
      ctl: 32.45,
      atl: 41.1,
    },
    "u1",
  );
  assert.equal(w.wellness_date, "2026-12-26");
  assert.equal(w.resting_hr, 54);
  assert.equal(w.hrv, 64.3);
  assert.equal(w.sleep_total_min, 460);
  assert.equal(w.sleep_score, 84);
  assert.equal(w.steps, 7850);
  assert.equal(w.ctl, 32.5);
  assert.equal(w.atl, 41.1);
});
