import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canEase,
  changeOpenSets,
  changeSet,
  describeStep,
  easeWorkout,
  nextStep,
} from "../src/lib/guide.js";

const set = (extra = {}) => ({
  weight_kg: 20,
  reps: 10,
  is_warmup: false,
  completed: false,
  ...extra,
});
const draftOf = (...setLists) => ({
  title: "Test",
  exercises: setLists.map((sets, i) => ({
    slug: `move_${i}`,
    name: i === 0 ? "Seated DB Press (heavy)" : "Weighted Plank",
    tracking_mode: i === 0 ? "weight_reps" : "duration",
    default_reps: 10,
    sets,
  })),
});

test("nextStep: walks every set in order, then ends", () => {
  let draft = draftOf([set({ is_warmup: true }), set(), set()], [set()]);
  const seen = [];
  for (let step = nextStep(draft); step; step = nextStep(draft)) {
    seen.push([step.exIndex, step.setIndex, step.setNumber, step.setCount]);
    draft = changeSet(draft, step, { completed: true });
  }
  assert.deepEqual(seen, [
    [0, 0, 0, 2],
    [0, 1, 1, 2],
    [0, 2, 2, 2],
    [1, 0, 1, 1],
  ]);
});

test("nextStep: passes over skipped exercises and copes with empty workouts", () => {
  const draft = draftOf([set()], [set()]);
  assert.equal(nextStep(draft, [0]).exIndex, 1);
  assert.equal(nextStep(draft, [0, 1]), null);
  assert.equal(nextStep(null), null);
  assert.equal(nextStep(draftOf([set({ reps: "" })])).reps, 10);
});

test("changeOpenSets: a new weight leaves done sets and warm-ups alone", () => {
  const draft = draftOf([
    set({ is_warmup: true }),
    set({ completed: true }),
    set(),
    set(),
  ]);
  const step = { exIndex: 0, setIndex: 2, isWarmup: false };
  const { sets } = changeOpenSets(draft, step, { weight_kg: 30 }).exercises[0];
  assert.deepEqual(
    sets.map((s) => s.weight_kg),
    [20, 20, 30, 30],
  );
  assert.equal(draft.exercises[0].sets[2].weight_kg, 20);
});

test("easeWorkout: one set less, never below two and never a done one", () => {
  const eased = easeWorkout(
    draftOf([set({ completed: true }), set(), set()], [set(), set()]),
  );
  assert.deepEqual(
    eased.exercises.map((e) => e.sets.length),
    [2, 2],
  );
  assert.equal(eased.exercises[0].sets[0].completed, true);
  const done = draftOf(Array(3).fill(set({ completed: true })));
  assert.equal(easeWorkout(done).exercises[0].sets.length, 3);
  assert.equal(canEase(draftOf([set(), set(), set()])), true);
  assert.equal(canEase(draftOf([set(), set()])), false);
});

test("describeStep: is easy to say out loud", () => {
  const draft = draftOf([set(), set()], [set({ weight_kg: 0, reps: 45 })]);
  assert.equal(
    describeStep(nextStep(draft)),
    "Seated dumbbell Press. Set 1 of 2. 10 reps with 20 kilos.",
  );
  assert.equal(
    describeStep(nextStep(draft, [0])),
    "Weighted Plank. Set 1 of 1. 45 seconds.",
  );
});
