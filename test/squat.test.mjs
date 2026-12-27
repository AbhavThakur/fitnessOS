import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSquatCounter,
  measureSquat,
  summariseSet,
} from "../src/lib/squat.js";

const rad = (deg) => (deg * Math.PI) / 180;

/** A side-on person. `drop` 0 is standing, 1 is a level thigh. */
function pose(drop, { lean = 38, visibility = 0.9, aspect = 0.5625 } = {}) {
  const shin = rad(30 * drop);
  const thigh = rad(90 * drop);
  const torso = rad(lean * drop);
  const ankle = { x: 0.3, y: 0.9 };
  const knee = {
    x: ankle.x + 0.22 * Math.sin(shin),
    y: ankle.y - 0.22 * Math.cos(shin),
  };
  const hip = {
    x: knee.x - 0.24 * Math.sin(thigh),
    y: knee.y - 0.24 * Math.cos(thigh),
  };
  const shoulder = {
    x: hip.x + 0.28 * Math.sin(torso),
    y: hip.y - 0.28 * Math.cos(torso),
  };
  const points = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0.1,
  }));
  Object.entries({ 12: shoulder, 24: hip, 26: knee, 28: ankle }).forEach(
    ([i, p]) => {
      points[i] = { x: p.x / aspect, y: p.y, visibility };
    },
  );
  return points;
}

/** Plays reps of { down, up, depth, lean } at a frame rate, with camera shake. */
function play(reps, { fps = 30, shake = 0 } = {}) {
  const counter = createSquatCounter();
  const statuses = [];
  let time = 0;
  const frame = (drop, lean) => {
    const points = pose(drop, { lean });
    if (shake)
      for (const [i, p] of points.entries())
        p.x += shake * Math.sin(time * 0.31 + i);
    statuses.push(counter.push(points, time, 0.5625).status);
    time += 1000 / fps;
  };
  const move = (sec, from, to, lean) => {
    const frames = Math.round(sec * fps);
    for (let i = 1; i <= frames; i++) {
      const eased = (1 - Math.cos((Math.PI * i) / frames)) / 2;
      frame(from + (to - from) * eased, lean);
    }
  };
  for (const { down = 2, up = 1, depth = 1.05, lean } of reps) {
    for (let i = 0; i < fps / 2; i++) frame(0, lean);
    move(down, 0, depth, lean);
    move(up, depth, 0, lean);
  }
  for (let i = 0; i < fps / 2; i++) frame(0);
  return { reps: counter.reps, statuses };
}

test("measureSquat: reads angles in a tall phone picture", () => {
  const standing = measureSquat(pose(0), 0.5625);
  assert.equal(standing.side, "right");
  assert.equal(Math.round(standing.knee), 180);
  assert.equal(Math.round(standing.thigh), 90);
  const level = measureSquat(pose(1), 0.5625);
  assert.equal(Math.round(level.knee), 60);
  assert.ok(Math.abs(level.thigh) < 0.5, String(level.thigh));
  assert.equal(Math.round(level.lean), 38);
  assert.equal(measureSquat(pose(0, { visibility: 0.2 }), 0.5625), null);
});

test("counter: counts and times good reps", () => {
  const { reps } = play([{}, {}, {}]);
  assert.equal(reps.length, 3);
  assert.deepEqual(
    reps.map((r) => r.note),
    ["Good rep", "Good rep", "Good rep"],
  );
  for (const r of reps) {
    assert.ok(Math.abs(r.lowerSec - 1.8) < 0.3, String(r.lowerSec));
    assert.ok(Math.abs(r.riseSec - 0.9) < 0.3, String(r.riseSec));
  }
});

test("counter: a steady 1.2 second descent is not called too fast", () => {
  assert.equal(play([{ down: 1.2 }]).reps[0].note, "Good rep");
});

test("counter: gives the same count on a slow or shaky camera", () => {
  assert.equal(play([{}, {}, {}], { fps: 12 }).reps.length, 3);
  assert.equal(play([{}, {}, {}], { shake: 0.008 }).reps.length, 3);
});

test("counter: one clear note per rep", () => {
  const notes = (rep) => play([rep]).reps.map((r) => r.note);
  assert.deepEqual(notes({ depth: 0.75 }), ["Go a little deeper"]);
  assert.deepEqual(notes({ down: 0.6 }), ["Lower more slowly"]);
  assert.deepEqual(notes({ lean: 62 }), ["Keep your chest up"]);
});

test("counter: a small knee bend is not a rep", () => {
  const { reps, statuses } = play([{ depth: 0.45 }]);
  assert.equal(reps.length, 0);
  assert.ok(statuses.includes("shallow"));
});

test("counter: walking out of view mid-rep does not count", () => {
  const counter = createSquatCounter();
  counter.push(pose(0), 0, 0.5625);
  counter.push(pose(1), 500, 0.5625);
  assert.equal(counter.push(null, 900).status, "hidden");
  counter.push(null, 1600);
  counter.push(pose(0), 1700, 0.5625);
  assert.equal(counter.reps.length, 0);
});

test("summariseSet: names the most common problem", () => {
  const { reps } = play([{}, { depth: 0.75 }, { depth: 0.75 }, { down: 0.6 }]);
  assert.deepEqual(summariseSet(reps), {
    count: 4,
    good: 1,
    tip: "Go a little deeper",
  });
  assert.equal(summariseSet([]), null);
});
