import { test } from "node:test";
import assert from "node:assert/strict";
import {
  airFor,
  buildPins,
  placeForDay,
  placeForPlan,
  recentMuscles,
} from "../src/lib/scene.js";

const now = new Date(2026, 11, 27, 13);
const hoursAgo = (h) => new Date(now.getTime() - h * 3600000).toISOString();

test("places: follow the plan today and the longest session on past days", () => {
  assert.equal(placeForPlan("workout"), "gym");
  assert.equal(placeForPlan("rest"), "camp");
  assert.equal(placeForDay([]), "camp");
  assert.equal(
    placeForDay([
      { title: "Upper A", duration_sec: 1800 },
      { activity_type: "badminton", duration_sec: 4000 },
    ]),
    "court",
  );
  assert.equal(placeForDay([{ title: "Upper A", duration_sec: 10 }]), "gym");
});

test("airFor: covers the whole day", () => {
  const at = (h) => airFor(new Date(2026, 0, 1, h));
  assert.deepEqual([4, 5, 9, 17, 20].map(at), [
    "night",
    "morning",
    "day",
    "evening",
    "night",
  ]);
});

test("recentMuscles: only what is known, only the last two days", () => {
  const muscles = recentMuscles({
    now,
    workoutSessions: [
      { id: "a", title: "Upper A", started_at: hoursAgo(30) },
      { id: "old", title: "Legs", started_at: hoursAgo(60) },
    ],
    workoutSets: [
      { session_id: "a", category: "Chest" },
      { session_id: "a", category: "Arms", is_warmup: true },
      { session_id: "old", category: "Legs" },
    ],
    activities: [
      { activity_type: "badminton", started_at: hoursAgo(20) },
      { activity_type: "gym", started_at: hoursAgo(5) },
    ],
  });
  assert.deepEqual(
    muscles.map((m) => m.name),
    ["Legs", "Chest"],
  );
});

test("buildPins: says what is missing and compares the pulse with normal", () => {
  const pins = buildPins({
    now,
    signals: [
      { key: "rhr", value: "57 bpm", amount: 57, usual: 52, status: "watch" },
    ],
    muscles: [{ name: "Legs", source: "Badminton", started_at: hoursAgo(20) }],
  });
  assert.deepEqual(
    pins.map((p) => [p.spot, p.value, p.note]),
    [
      ["head", "Sleep missing", "wear the watch to bed"],
      ["heart", "57 bpm", "5 above normal"],
      ["Legs", "Legs worked", "Badminton yesterday"],
    ],
  );
});
