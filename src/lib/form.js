/** Counts, times and rates reps of any exercise in formMoves.js from pose points. */

const SIDES = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
};
const MIN_VISIBILITY = 0.5;
const SWITCH_SIDE = 0.2;
const SMOOTH_MS = 80;
const LOST_MS = 700;
const START_MARGIN = 5;
const END_MARGIN = 2;
const LEAVE_MARGIN = 5;
const SHORTEST_REP_MS = 600;
const GOOD = "Good rep";

const degrees = (rad) => (rad * 180) / Math.PI;

function angleAt(a, b, c) {
  if (!a || !b || !c) return null;
  const u = { x: a.x - b.x, y: a.y - b.y };
  const v = { x: c.x - b.x, y: c.y - b.y };
  const cos =
    (u.x * v.x + u.y * v.y) /
    (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  return degrees(Math.acos(Math.min(1, Math.max(-1, cos))));
}

/** Degrees the hips are below (+) or above (-) a straight line from shoulder to ankle. */
function hipSag(shoulder, hip, ankle) {
  const bend = angleAt(shoulder, hip, ankle);
  if (bend == null || Math.abs(ankle.x - shoulder.x) < 0.05) return null;
  const along = (hip.x - shoulder.x) / (ankle.x - shoulder.x);
  const lineY = shoulder.y + along * (ankle.y - shoulder.y);
  return (180 - bend) * Math.sign(hip.y - lineY);
}

function measureSide(landmarks, side, aspect) {
  const { shoulder, elbow, wrist, hip, knee, ankle } = Object.fromEntries(
    Object.entries(SIDES[side]).map(([name, i]) => {
      const p = landmarks[i];
      return [
        name,
        p && p.visibility >= MIN_VISIBILITY
          ? { x: p.x * aspect, y: p.y }
          : null,
      ];
    }),
  );
  const torso =
    shoulder && hip && Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y);
  return {
    elbow: angleAt(shoulder, elbow, wrist),
    knee: angleAt(hip, knee, ankle),
    hip: angleAt(shoulder, hip, knee),
    armLift: angleAt(hip, shoulder, elbow),
    // 90 is standing, 0 is a level thigh, below 0 the hip is under the knee
    thigh:
      hip && knee
        ? degrees(Math.atan2(knee.y - hip.y, Math.abs(hip.x - knee.x)))
        : null,
    lean: torso
      ? degrees(Math.atan2(Math.abs(shoulder.x - hip.x), hip.y - shoulder.y))
      : null,
    // Signed, so swinging from front to back adds up instead of cancelling out
    tilt: torso
      ? degrees(Math.atan2(shoulder.x - hip.x, hip.y - shoulder.y))
      : null,
    // Hand height above the shoulder, in lengths of the upper body
    reach: torso && wrist ? (shoulder.y - wrist.y) / torso : null,
    sag: hipSag(shoulder, hip, ankle),
  };
}

function averageSides(a, b) {
  return Object.fromEntries(
    Object.keys(a).map((key) => [
      key,
      a[key] == null || b[key] == null
        ? (a[key] ?? b[key])
        : (a[key] + b[key]) / 2,
    ]),
  );
}

/** Watches one or both sides. `aspect` is video width / height. */
function createMeasure({ needs, both }) {
  let side = null;
  return (landmarks, aspect) => {
    const seen = (name) =>
      Math.min(...needs.map((j) => landmarks[SIDES[name][j]]?.visibility ?? 0));
    const left = seen("left");
    const right = seen("right");
    if (Math.max(left, right) < MIN_VISIBILITY) return null;
    if (both && Math.min(left, right) >= MIN_VISIBILITY)
      return averageSides(
        measureSide(landmarks, "left", aspect),
        measureSide(landmarks, "right", aspect),
      );
    const better = left >= right ? "left" : "right";
    const lead = Math.abs(left - right);
    const current = side === "left" ? left : right;
    if (!side || current < MIN_VISIBILITY || lead > SWITCH_SIDE) side = better;
    return measureSide(landmarks, side, aspect);
  };
}

// Shoulder width in lengths of the upper body: about 0.7 from the front, near 0 from the side
const SIDE_ON_MAX = 0.5;
const FACING_MIN = 0.4;

/** Is the person turned the way this exercise is filmed? */
export function isTurnedRight(move, landmarks, aspect = 1) {
  const seen = (i) => landmarks[i]?.visibility >= MIN_VISIBILITY;
  const apart = (a, b) =>
    Math.hypot(
      (landmarks[a].x - landmarks[b].x) * aspect,
      landmarks[a].y - landmarks[b].y,
    );
  const { left, right } = SIDES;
  const near = [left, right].find((s) => seen(s.shoulder) && seen(s.hip));
  // Without the upper body in the picture there is nothing to judge
  if (!near) return true;
  const isBoth = seen(left.shoulder) && seen(right.shoulder);
  const width = isBoth
    ? apart(left.shoulder, right.shoulder) /
      (apart(near.shoulder, near.hip) || 1)
    : 0;
  return move.view === "side" ? width < SIDE_ON_MAX : width > FACING_MIN;
}

function createSmoother() {
  let last = null;
  let lastTime = 0;
  return {
    reset: () => (last = null),
    next: (values, time) => {
      const blend = last
        ? 1 - Math.exp(-Math.max(0, time - lastTime) / SMOOTH_MS)
        : 1;
      last = Object.fromEntries(
        Object.entries(values).map(([key, v]) => {
          const before = last?.[key];
          if (v == null) return [key, before ?? null];
          return [key, before == null ? v : before + (v - before) * blend];
        }),
      );
      lastTime = time;
      return last;
    },
  };
}

const widen = (range, values) => {
  for (const [key, v] of Object.entries(values)) {
    if (v == null) continue;
    range.min[key] = Math.min(range.min[key] ?? v, v);
    range.max[key] = Math.max(range.max[key] ?? v, v);
  }
};

/** Feed it one frame at a time: `push(landmarks, timeMs, aspect)`. */
export function createRepCounter(move) {
  const reps = [];
  const measure = createMeasure(move);
  const smoother = createSmoother();
  // Every exercise is read as "high at the start, low at the end"
  const level = (value) => (move.way === -1 ? value : -value);
  const [rest, start, count] = [move.rest, move.start, move.count].map(level);
  let lastSeen = null;
  let current = null;
  let restAt = null;
  let highest = -Infinity;

  const forget = () => {
    smoother.reset();
    current = null;
    restAt = null;
    highest = -Infinity;
  };

  const finishRep = (done, time) => {
    // The first pictures can jump around before the model has found the body
    if (time - done.startedAt < SHORTEST_REP_MS) return false;
    const { path, lowest, range } = done;
    const arrived = path.find((p) => p.at <= lowest + END_MARGIN).time;
    const left = path.findLast((p) => p.at <= lowest + LEAVE_MARGIN).time;
    const outSec = (arrived - done.startedAt) / 1000;
    const backSec = (time - left) / 1000;
    const rep = {
      ...range,
      quick: move.quick,
      lowerSec: move.lower === "out" ? outSec : backSec,
      liftSec: move.lower === "out" ? backSec : outSec,
    };
    if (move.real && !move.real(rep)) return false;
    reps.push({
      lowerSec: rep.lowerSec,
      liftSec: rep.liftSec,
      note: move.tips.find((tip) => tip.when(rep))?.say || GOOD,
    });
    return true;
  };

  const push = (landmarks, time, aspect = 1) => {
    if (lastSeen != null && time - lastSeen > LOST_MS) forget();
    const seen = landmarks ? measure(landmarks, aspect) : null;
    if (seen?.[move.main] == null) return { status: "hidden", reps };
    lastSeen = time;
    const values = smoother.next(seen, time);
    const at = level(values[move.main]);

    if (at >= rest) {
      const done = current;
      current = null;
      if (done) highest = -Infinity;
      highest = Math.max(highest, at);
      // A rep starts when the body leaves its furthest start position, not at the limit
      if (at >= highest - START_MARGIN) restAt = time;
      if (!done) return { status: "resting", reps };
      if (done.lowest > count) return { status: "short", reps };
      return { status: finishRep(done, time) ? "counted" : "resting", reps };
    }

    // Moving into place before the start position is not half a rep
    if (!current && restAt != null && at < start)
      current = {
        startedAt: restAt,
        lowest: at,
        path: [],
        range: { min: {}, max: {} },
      };
    if (!current) return { status: "ready", reps };

    current.path.push({ time, at });
    current.lowest = Math.min(current.lowest, at);
    widen(current.range, values);
    return { status: "moving", reps };
  };

  return { push, reps };
}

const HOLD_LEAN = 55;
const HOLD_SAG = 14;
const HOLD_GAP_MS = 700;

/** Times a hold such as the plank, and how much of it was in a straight line. */
export function createHoldTimer(move) {
  const measure = createMeasure(move);
  const smoother = createSmoother();
  let last = null;
  let total = 0;
  let straight = 0;
  let bentSince = null;
  const seconds = () => ({
    seconds: Math.floor(total / 1000),
    straight: Math.floor(straight / 1000),
  });

  const push = (landmarks, time, aspect = 1) => {
    const seen = landmarks ? measure(landmarks, aspect) : null;
    if (seen?.lean == null) return { status: "hidden", ...seconds() };
    const { lean, sag } = smoother.next(seen, time);
    if (lean < HOLD_LEAN || sag == null) {
      last = null;
      return { status: "ready", ...seconds() };
    }
    const step = last != null && time - last < HOLD_GAP_MS ? time - last : 0;
    last = time;
    total += step;
    const isStraight = Math.abs(sag) <= HOLD_SAG;
    if (isStraight) straight += step;
    bentSince = isStraight ? null : (bentSince ?? time);
    const tip =
      bentSince != null && time - bentSince > 1000
        ? sag > 0
          ? "Lift your hips"
          : "Lower your hips"
        : null;
    return { status: "holding", tip, ...seconds() };
  };

  return { push, seconds };
}

/** One tip for the whole set: whatever came up most often. */
export function summariseSet(reps) {
  if (reps.length === 0) return null;
  const good = reps.filter((r) => r.note === GOOD).length;
  const counts = new Map();
  for (const { note } of reps)
    if (note !== GOOD) counts.set(note, (counts.get(note) || 0) + 1);
  const [tip] = [...counts].sort((a, b) => b[1] - a[1])[0] || [
    "Keep doing exactly this",
  ];
  return { count: reps.length, good, tip };
}

/** Puts a checked set into the running workout, or starts one with it. */
export function addCheckedSet(draft, exercise, { reps, weight_kg, startedAt }) {
  const done = { weight_kg, reps, is_warmup: false, completed: true };
  const restSec = exercise.default_rest_sec ?? 90;
  const base = draft || {
    id: crypto.randomUUID(),
    routine_id: null,
    title: "Today's workout",
    started_at: new Date(startedAt).toISOString(),
    exercises: [],
    notes: "",
  };
  const index = base.exercises.findLastIndex((e) => e.slug === exercise.slug);
  const exercises =
    index === -1
      ? [
          ...base.exercises,
          {
            slug: exercise.slug,
            name: exercise.name,
            category: exercise.category || "General",
            tracking_mode: exercise.tracking_mode || "weight_reps",
            default_sets: exercise.default_sets || 3,
            default_reps: exercise.default_reps || 10,
            default_rest_sec: restSec,
            sets: [done],
          },
        ]
      : base.exercises.map((e, i) => {
          if (i !== index) return e;
          const next = e.sets.findIndex((s) => !s.completed && !s.is_warmup);
          return {
            ...e,
            sets:
              next === -1
                ? [...e.sets, done]
                : e.sets.map((s, j) => (j === next ? done : s)),
          };
        });
  return {
    ...base,
    exercises,
    ended_at: null,
    rest_end_ms: restSec > 0 ? Date.now() + restSec * 1000 : null,
  };
}
