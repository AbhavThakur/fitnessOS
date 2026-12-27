import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_EXERCISES, starterRoutines } from "../src/data/defaults.js";
import {
  addCheckedSet,
  createHoldTimer,
  createRepCounter,
  isTurnedRight,
  summariseSet,
} from "../src/lib/form.js";
import { demoJoints } from "../src/lib/formDemo.js";
import { MOVES } from "../src/lib/formMoves.js";

const ASPECT = 0.5625;
const INDEX = {
  shoulder: 12,
  elbow: 14,
  wrist: 16,
  hip: 24,
  knee: 26,
  ankle: 28,
};

/** The demo person as the camera would report it. */
function landmarksAt(move, t, { visibility = 0.9, shake = 0 } = {}) {
  const { near, far } = demoJoints(move, t);
  const points = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0,
  }));
  for (const [joint, i] of Object.entries(INDEX))
    for (const [half, offset, seen] of [
      [near, 0, visibility],
      [far, -1, move.view === "side" ? 0.3 : visibility],
    ])
      points[i + offset] = {
        x: (0.3 + half[joint][0] + shake * Math.sin(i * 3)) / ASPECT,
        y: 0.5 + half[joint][1],
        visibility: seen,
      };
  return points;
}

/** Plays reps of { out, back, depth } at a frame rate. */
function play(move, reps, { fps = 30, shake = 0 } = {}) {
  const counter = createRepCounter(move);
  const statuses = [];
  let time = 0;
  const frame = (t) => {
    const wobble = shake * Math.sin(time * 0.31);
    statuses.push(
      counter.push(landmarksAt(move, t, { shake: wobble }), time, ASPECT)
        .status,
    );
    time += 1000 / fps;
  };
  const glide = (sec, from, to) => {
    const frames = Math.round(sec * fps);
    for (let i = 1; i <= frames; i++)
      frame(from + ((to - from) * (1 - Math.cos((Math.PI * i) / frames))) / 2);
  };
  for (const { out = 1.6, back = 1.6, depth = 1 } of reps) {
    for (let i = 0; i < fps / 2; i++) frame(0);
    glide(out, 0, depth);
    glide(back, depth, 0);
  }
  for (let i = 0; i < fps / 2; i++) frame(0);
  return {
    reps: counter.reps,
    notes: counter.reps.map((r) => r.note),
    statuses,
  };
}

const counted = Object.entries(MOVES).filter(([, m]) => !m.hold);

test("moves: every one is a real exercise in the app", () => {
  const slugs = new Set(DEFAULT_EXERCISES.map((e) => e.slug));
  for (const slug of Object.keys(MOVES)) assert.ok(slugs.has(slug), slug);
  assert.equal(Object.keys(MOVES).length, 27);
});

test("home plan: every exercise is in the library and counted by the camera", () => {
  const slugs = new Set(DEFAULT_EXERCISES.map((e) => e.slug));
  const home = starterRoutines("home");
  assert.equal(home.length, 2);
  for (const { slug } of home.flatMap((r) => r.exercises))
    assert.ok(slugs.has(slug) && MOVES[slug], slug);
  assert.equal(starterRoutines("upper_lower").length, 5);
  assert.deepEqual(starterRoutines("blank"), []);
});

for (const [slug, move] of counted) {
  test(`${slug}: counts clean reps as good, also on a slow or shaky camera`, () => {
    assert.deepEqual(play(move, [{}, {}, {}]).notes, Array(3).fill("Good rep"));
    assert.equal(play(move, [{}, {}, {}], { fps: 12 }).reps.length, 3);
    assert.equal(play(move, [{}, {}, {}], { shake: 0.006 }).reps.length, 3);
  });

  test(`${slug}: a small movement does not count, a rushed one gets a tip`, () => {
    assert.equal(play(move, [{ depth: 0.3 }]).reps.length, 0);
    const rushed = move.lower === "out" ? { out: 0.6 } : { back: 0.45 };
    const { notes } = play(move, [rushed]);
    assert.equal(notes.length, 1);
    if (move.untimed) assert.equal(notes[0], "Good rep");
    else assert.match(notes[0], /more slowly/);
  });
}

test("setup: the picture and the words agree on where the phone goes", () => {
  for (const [slug, move] of Object.entries(MOVES))
    assert.match(move.place, new RegExp(move.phone), slug);
});

test("isTurnedRight: tells side-on from facing the phone", () => {
  const side = landmarksAt(MOVES.barbell_curl, 0);
  const front = landmarksAt(MOVES.lateral_raise, 0);
  assert.equal(isTurnedRight(MOVES.barbell_curl, side, ASPECT), true);
  assert.equal(isTurnedRight(MOVES.barbell_curl, front, ASPECT), false);
  assert.equal(isTurnedRight(MOVES.lateral_raise, front, ASPECT), true);
  assert.equal(isTurnedRight(MOVES.lateral_raise, side, ASPECT), false);
});

test("tips: name the actual problem", () => {
  const changed = (slug, demo, rep = {}) => {
    const move = MOVES[slug];
    return play({ ...move, demo: { ...move.demo, ...demo } }, [rep]).notes;
  };
  assert.deepEqual(changed("barbell_squat", {}, { depth: 0.76 }), [
    "Go a little deeper",
  ]);
  assert.deepEqual(changed("barbell_squat", { torso: [180, 118] }), [
    "Keep your chest up",
  ]);
  assert.deepEqual(changed("rdl", { thigh: [0, 50], shin: [0, -40] }), [
    "Bend at the hips, not the knees",
  ]);
  assert.deepEqual(changed("barbell_curl", { torso: [160, 185] }), [
    "Keep your body still",
  ]);
  assert.deepEqual(
    changed("overhead_press", { arm: [28, 168], fore: [172, 198] }),
    ["Straighten your arms fully"],
  );
  assert.deepEqual(
    changed("push_ups", {
      torso: [118, 106],
      thigh: [-100, -112],
      shin: [-66, -78],
    }),
    ["Lift your hips in line with your body"],
  );
  assert.deepEqual(
    changed("lateral_raise", { arm: [12, 130], fore: [10, 130] }),
    ["Stop at shoulder height"],
  );
});

test("other movements are not mistaken for the chosen one", () => {
  const as = (slug, demoOf) =>
    play({ ...MOVES[slug], demo: MOVES[demoOf].demo }, [{}, {}]).reps.length;
  assert.equal(as("push_ups", "barbell_curl"), 0);
  assert.equal(as("overhead_press", "tricep_pushdown"), 0);
  assert.equal(as("barbell_row", "barbell_curl"), 0);
  assert.equal(as("barbell_squat", "barbell_curl"), 0);
});

test("counter: walking out of view mid-rep does not count", () => {
  const move = MOVES.barbell_squat;
  const counter = createRepCounter(move);
  counter.push(landmarksAt(move, 0), 0, ASPECT);
  counter.push(landmarksAt(move, 1), 500, ASPECT);
  assert.equal(counter.push(null, 900).status, "hidden");
  counter.push(landmarksAt(move, 0), 1700, ASPECT);
  assert.equal(counter.reps.length, 0);
});

test("counter: a jump in the picture is not a rep", () => {
  const move = MOVES.rdl;
  const counter = createRepCounter(move);
  [0, 0, 1, 1, 1, 1, 0, 0, 0, 0].forEach((t, i) =>
    counter.push(landmarksAt(move, t), i * 60, ASPECT),
  );
  assert.equal(counter.reps.length, 0);
});

test("plank: times the hold and notices dropped hips", () => {
  const move = MOVES.plank;
  const timer = createHoldTimer(move);
  const sagging = {
    ...move,
    demo: {
      ...move.demo,
      thigh: [-100, -100],
      shin: [-66, -66],
      torso: [118, 118],
    },
  };
  let state;
  let time = 0;
  const hold = (shape, sec) => {
    for (let i = 0; i < sec * 30; i++, time += 1000 / 30)
      state = timer.push(landmarksAt(shape, 0), time, ASPECT);
  };
  hold(move, 10);
  assert.equal(state.status, "holding");
  hold(sagging, 5);
  assert.equal(state.tip, "Lift your hips");
  assert.ok(Math.abs(state.seconds - 15) <= 1);
  assert.ok(Math.abs(state.straight - 10) <= 1);
  hold(MOVES.barbell_curl, 3);
  assert.equal(state.status, "ready");
  assert.ok(Math.abs(state.seconds - 15) <= 1);
});

test("summariseSet: names the most common problem", () => {
  const note = (text) => ({ note: text });
  assert.deepEqual(
    summariseSet([note("Good rep"), note("A"), note("B"), note("B")]),
    { count: 4, good: 1, tip: "B" },
  );
  assert.equal(summariseSet([]), null);
});

test("addCheckedSet: starts a workout, then fills the next open set", () => {
  const curl = DEFAULT_EXERCISES.find((e) => e.slug === "barbell_curl");
  const set = { reps: 9, weight_kg: 25, startedAt: Date.now() - 60000 };
  const fresh = addCheckedSet(null, curl, set);
  assert.equal(fresh.exercises.length, 1);
  assert.deepEqual(fresh.exercises[0].sets, [
    { weight_kg: 25, reps: 9, is_warmup: false, completed: true },
  ]);

  const open = { weight_kg: 20, reps: 10, is_warmup: false, completed: false };
  const warmup = { ...open, is_warmup: true };
  const draft = {
    ...fresh,
    exercises: [{ ...fresh.exercises[0], sets: [warmup, open, open] }],
  };
  const [{ sets }] = addCheckedSet(draft, curl, set).exercises;
  assert.deepEqual(
    sets.map((s) => s.completed),
    [false, true, false],
  );
  assert.equal(sets.length, 3);
  assert.equal(addCheckedSet(fresh, curl, set).exercises[0].sets.length, 2);
  assert.equal(draft.exercises[0].sets[1].completed, false);
});
