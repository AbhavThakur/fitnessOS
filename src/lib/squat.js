/** Counts squats from pose points filmed from the side, and times and rates each one. */

const SIDES = {
  left: { shoulder: 11, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, hip: 24, knee: 26, ankle: 28 },
};
const MIN_VISIBILITY = 0.5;
const SMOOTH_MS = 80;
const LOST_MS = 700;

const STANDING_KNEE = 158;
const STARTED_KNEE = 140;
const COUNTED_KNEE = 115;
const PARALLEL_THIGH = 10;
const FAST_LOWERING_SEC = 0.8;
const BIG_LEAN = 50;
const TALL_MARGIN = 5;
const BOTTOM_MARGIN = 2;

const degrees = (rad) => (rad * 180) / Math.PI;

/** `aspect` is video width / height, because x and y each run from 0 to 1. */
export function measureSquat(landmarks, aspect = 1) {
  const seen = (side) =>
    Math.min(
      ...Object.values(SIDES[side]).map((i) => landmarks[i]?.visibility ?? 0),
    );
  const side = seen("left") >= seen("right") ? "left" : "right";
  if (seen(side) < MIN_VISIBILITY) return null;

  const [shoulder, hip, knee, ankle] = Object.values(SIDES[side]).map((i) => ({
    x: landmarks[i].x * aspect,
    y: landmarks[i].y,
  }));
  const thigh = { x: hip.x - knee.x, y: hip.y - knee.y };
  const shin = { x: ankle.x - knee.x, y: ankle.y - knee.y };
  const cos =
    (thigh.x * shin.x + thigh.y * shin.y) /
    (Math.hypot(thigh.x, thigh.y) * Math.hypot(shin.x, shin.y) || 1);
  return {
    side,
    knee: degrees(Math.acos(Math.min(1, Math.max(-1, cos)))),
    // 90 is standing, 0 is a level thigh, below 0 the hip is under the knee
    thigh: degrees(Math.atan2(-thigh.y, Math.abs(thigh.x))),
    lean: degrees(Math.atan2(Math.abs(shoulder.x - hip.x), hip.y - shoulder.y)),
  };
}

function rateRep(rep) {
  if (rep.thigh > PARALLEL_THIGH) return "Go a little deeper";
  if (rep.lowerSec < FAST_LOWERING_SEC) return "Lower more slowly";
  if (rep.lean > BIG_LEAN) return "Keep your chest up";
  return "Good rep";
}

/** Feed it one frame at a time: `push(landmarks, timeMs, aspect)`. */
export function createSquatCounter() {
  const reps = [];
  let smooth = null;
  let lastSeen = null;
  let current = null;
  let standingAt = null;
  let tallest = 0;

  const forget = () => {
    smooth = null;
    current = null;
    standingAt = null;
    tallest = 0;
  };

  const push = (landmarks, time, aspect) => {
    const seen = landmarks ? measureSquat(landmarks, aspect) : null;
    if (!seen) {
      if (lastSeen != null && time - lastSeen > LOST_MS) forget();
      return { status: "hidden", reps };
    }
    if (lastSeen != null && time - lastSeen > LOST_MS) forget();
    const blend = smooth
      ? 1 - Math.exp(-Math.max(0, time - lastSeen) / SMOOTH_MS)
      : 1;
    const mix = (key) =>
      smooth ? smooth[key] + (seen[key] - smooth[key]) * blend : seen[key];
    smooth = { knee: mix("knee"), thigh: mix("thigh"), lean: mix("lean") };
    lastSeen = time;

    if (smooth.knee >= STANDING_KNEE) {
      const done = current;
      current = null;
      if (done) tallest = 0;
      tallest = Math.max(tallest, smooth.knee);
      // Lowering starts when the knees leave their straightest, not at the limit above
      if (smooth.knee >= tallest - TALL_MARGIN) standingAt = time;
      if (!done) return { status: "standing", reps, ...smooth };
      if (done.knee > COUNTED_KNEE)
        return { status: "shallow", reps, ...smooth };
      const rep = {
        knee: Math.round(done.knee),
        thigh: Math.round(done.thigh),
        lean: Math.round(done.lean),
        lowerSec:
          (done.path.find((p) => p.knee <= done.knee + BOTTOM_MARGIN).time -
            done.startedAt) /
          1000,
        riseSec: (time - done.bottomAt) / 1000,
      };
      reps.push({ ...rep, note: rateRep(rep) });
      return { status: "counted", reps, ...smooth };
    }

    // A set only starts from standing, so sitting into frame is not half a rep
    if (!current && standingAt != null && smooth.knee < STARTED_KNEE)
      current = { startedAt: standingAt, bottomAt: time, path: [], ...smooth };
    if (!current) return { status: "ready", reps, ...smooth };

    current.path.push({ time, knee: smooth.knee });
    if (smooth.knee < current.knee) {
      current.knee = smooth.knee;
      current.bottomAt = time;
    }
    current.thigh = Math.min(current.thigh, smooth.thigh);
    current.lean = Math.max(current.lean, smooth.lean);
    return {
      status: time === current.bottomAt ? "lowering" : "rising",
      reps,
      ...smooth,
    };
  };

  return { push, reps };
}

/** One tip for the whole set: whatever came up most often. */
export function summariseSet(reps) {
  if (reps.length === 0) return null;
  const good = reps.filter((r) => r.note === "Good rep").length;
  const counts = new Map();
  for (const { note } of reps)
    if (note !== "Good rep") counts.set(note, (counts.get(note) || 0) + 1);
  const [tip] = [...counts].sort((a, b) => b[1] - a[1])[0] || [
    "Keep doing exactly this",
  ];
  return { count: reps.length, good, tip };
}
