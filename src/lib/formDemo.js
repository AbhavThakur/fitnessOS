/** Joints of the demo person at any moment of a movement, for drawings and tests. */

const LENGTH = {
  torso: 0.28,
  neck: 0.1,
  upper: 0.16,
  fore: 0.15,
  thigh: 0.24,
  shin: 0.23,
};
const SEATED_THIGH = 0.09;
const SHOULDER_HALF = 0.09;
const HIP_HALF = 0.055;

const mix = ([a, b], t) => a + (b - a) * t;

/** Angle 0 points down, 90 the way the person faces, 180 up. */
const step = ([x, y], length, angle) => {
  const rad = (angle * Math.PI) / 180;
  return [x + length * Math.sin(rad), y + length * Math.cos(rad)];
};

function side({ demo }, t, isFar) {
  const at = (key) => mix(demo[key], t);
  const hip = [0, 0];
  const shoulder = step(hip, LENGTH.torso, at("torso"));
  const elbow = step(shoulder, LENGTH.upper, at("arm"));
  const wrist = step(elbow, LENGTH.fore, at("fore"));
  const knee = step(
    hip,
    LENGTH.thigh,
    isFar && demo.farThigh ? at("farThigh") : at("thigh"),
  );
  const ankle = step(
    knee,
    LENGTH.shin,
    isFar && demo.farShin ? at("farShin") : at("shin"),
  );
  const head = step(shoulder, LENGTH.neck, at(demo.head ? "head" : "torso"));
  return { hip, shoulder, elbow, wrist, knee, ankle, head };
}

function front(move, t, sign) {
  const at = (key) => mix(move.demo[key], t) * sign;
  const hip = [HIP_HALF * sign, 0];
  const shoulder = [SHOULDER_HALF * sign, -LENGTH.torso];
  const elbow = step(shoulder, LENGTH.upper, at("arm"));
  const wrist = step(elbow, LENGTH.fore, at("fore"));
  const knee = step(hip, move.seat ? SEATED_THIGH : LENGTH.thigh, at("thigh"));
  const ankle = step(knee, LENGTH.shin, at("shin"));
  return {
    hip,
    shoulder,
    elbow,
    wrist,
    knee,
    ankle,
    head: [0, -LENGTH.torso - LENGTH.neck],
  };
}

/** `near` is the side towards the phone; the anchor joint stays where it was at the start. */
export function demoJoints(move, t) {
  const isSide = move.view === "side";
  const build = (time) =>
    isSide
      ? { near: side(move, time, false), far: side(move, time, true) }
      : { near: front(move, time, 1), far: front(move, time, -1) };
  const anchor = move.anchor || (move.seat ? "hip" : "ankle");
  const now = build(t);
  const from = build(0).near[anchor];
  const to = now.near[anchor];
  const move2 = ([x, y]) => [x + from[0] - to[0], y + from[1] - to[1]];
  for (const half of [now.near, now.far])
    for (const joint of Object.keys(half)) half[joint] = move2(half[joint]);
  return now;
}
