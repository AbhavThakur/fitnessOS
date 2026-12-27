/** What the figure does in the share animation: one day of the person's sports, then rest. */

import { between } from "./figure.js";

export const STORY_SECONDS = 8;
const SPORT_SECONDS = 5;
const TIRED_UNTIL = 6.3;

export const LENGTHS = { thigh: 96, shin: 90, upper: 72, fore: 68 };

const MOVE_FOR_SPORT = {
  yoga: "yoga",
  gym: "lift",
  running: "run",
  walking: "walk",
  trekking: "walk",
  cycling: "ride",
  badminton: "smash",
};
// Morning to evening
const DAY_ORDER = ["yoga", "lift", "run", "walk", "ride", "jacks", "smash"];

export const moveFor = (sport) => MOVE_FOR_SPORT[sport] || "jacks";

/** `sports` lists the person's sports, the biggest first. */
export function storyboard(sports) {
  const moves = [...new Set(sports.map(moveFor))]
    .slice(0, 3)
    .sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b));
  const each = SPORT_SECONDS / moves.length;
  return [
    ...moves.map((move, i) => ({ move, from: i * each, to: (i + 1) * each })),
    { move: "tired", from: SPORT_SECONDS, to: TIRED_UNTIL },
    { move: "sleep", from: TIRED_UNTIL, to: STORY_SECONDS },
  ];
}

export const sceneAt = (board, t) =>
  board.find((scene) => t < scene.to) || board.at(-1);

const TURN = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
/** 0 to 1 and back once per period. */
const wave = (p, period) => (1 - Math.cos((p / period) * TURN)) / 2;
const reach = (from, degrees, length) => [
  from[0] + length * Math.cos((degrees * Math.PI) / 180),
  from[1] + length * Math.sin((degrees * Math.PI) / 180),
];

/** Elbow or knee for a limb from `root` towards `target`; `bend` picks its side. */
function joint(root, target, first, second, bend) {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const length = clamp(
    Math.hypot(dx, dy),
    Math.abs(first - second) + 1,
    first + second - 0.5,
  );
  const towards = Math.atan2(dy, dx);
  const opening = Math.acos(
    clamp(
      (first ** 2 + length ** 2 - second ** 2) / (2 * first * length),
      -1,
      1,
    ),
  );
  const mid = [
    root[0] + first * Math.cos(towards + bend * opening),
    root[1] + first * Math.sin(towards + bend * opening),
  ];
  const end = [
    root[0] + length * Math.cos(towards),
    root[1] + length * Math.sin(towards),
  ];
  return [mid, end];
}

/** Body points for a hip position; `wide` and `tall` turn or bow the torso. */
function torso({ hip, tilt = 0, wide = 1, tall = 1, nod = 0 }) {
  const rad = (tilt * Math.PI) / 180;
  const up = (x, y) => [
    hip[0] + x * wide * Math.cos(rad) - y * tall * Math.sin(rad),
    hip[1] + x * wide * Math.sin(rad) + y * tall * Math.cos(rad),
  ];
  const head = up(0, -166);
  return {
    hips: [up(-21, -2), up(21, -2)],
    shoulders: [up(-47, -112), up(47, -112)],
    neck: up(0, -124),
    head: [head[0], head[1] + nod],
  };
}

const FRONT = { knees: [1, -1], elbows: [-1, 1], facing: [-1, 1] };
const SIDE = { knees: [-1, -1], elbows: [1, 1], facing: [1, 1] };

function stride(p, { period, swing, rise, hipY, handY, handSwing }) {
  const phase = [0, Math.PI].map((shift) => (p / period) * TURN + shift);
  return {
    hip: [200, hipY - 6 * Math.abs(Math.sin(phase[0]))],
    feet: phase.map((a) => [
      200 + swing * Math.cos(a),
      418 - rise * Math.max(0, -Math.sin(a)),
    ]),
    hands: phase.map((a) => [
      200 - handSwing * Math.cos(a),
      handY + 14 * Math.cos(a),
    ]),
  };
}

const MOVES = {
  stand: () => ({
    ...FRONT,
    hip: [200, 236],
    elbows: [1, -1],
    hands: [
      [132, 258],
      [268, 258],
    ],
    feet: [
      [178, 420],
      [222, 420],
    ],
  }),
  lift: (p) => {
    const up = wave(p, 1.2);
    return {
      ...FRONT,
      hip: [200, 246 - 10 * up],
      hands: [
        [118 + 10 * up, 134 - 116 * up],
        [282 - 10 * up, 134 - 116 * up],
      ],
      feet: [
        [152, 420],
        [248, 420],
      ],
    };
  },
  run: (p) => ({
    ...SIDE,
    tilt: 9,
    wide: 0.72,
    ...stride(p, {
      period: 0.56,
      swing: 66,
      rise: 78,
      hipY: 246,
      handY: 190,
      handSwing: 62,
    }),
  }),
  walk: (p) => ({
    ...SIDE,
    tilt: 3,
    wide: 0.78,
    ...stride(p, {
      period: 0.9,
      swing: 46,
      rise: 30,
      hipY: 240,
      handY: 244,
      handSwing: 44,
    }),
  }),
  ride: (p) => {
    const turn = (p / 0.9) * TURN;
    return {
      ...SIDE,
      hip: [166, 262],
      tilt: 32,
      wide: 0.68,
      crank: turn,
      feet: [turn, turn + Math.PI].map((a) => [
        196 + 28 * Math.cos(a),
        372 + 28 * Math.sin(a),
      ]),
      hands: [
        [276, 256],
        [284, 252],
      ],
    };
  },
  yoga: (p) => ({
    ...FRONT,
    hip: [200 + 3 * Math.sin(p * 3), 236],
    hands: [
      [197, 2],
      [203, 2],
    ],
    // One foot rests against the other leg
    feet: [
      [212, 320],
      [216, 420],
    ],
  }),
  jacks: (p) => {
    const open = wave(p, 0.8);
    const { shoulders } = torso({ hip: [200, 236] });
    return {
      ...FRONT,
      hip: [200, 240 - 8 * open],
      hands: [
        reach(shoulders[0], 100 + 150 * open, 134),
        reach(shoulders[1], 80 - 150 * open, 134),
      ],
      feet: [
        [180 - 62 * open, 420],
        [220 + 62 * open, 420],
      ],
    };
  },
  smash: (p) => {
    const c = (p % 1.4) / 1.4;
    const mix = (from, to, a, b) =>
      from + (to - from) * clamp((c - a) / (b - a));
    // Degrees of the racket arm: drawn back, swung over the top, then returned
    const swing =
      c < 0.4
        ? mix(-60, -30, 0, 0.4)
        : c < 0.72
          ? mix(-30, -205, 0.4, 0.66)
          : mix(155, -60, 0.72, 1);
    const jump = 40 * Math.sin(Math.PI * clamp((c - 0.25) / 0.5));
    const hip = [200, 244 - jump];
    const { shoulders } = torso({ hip });
    return {
      ...FRONT,
      hip,
      swing,
      cycle: c,
      hands: [
        c < 0.45 ? [104, 62 - jump] : [134, mix(62, 252, 0.45, 0.65) - jump],
        reach(shoulders[1], swing, 130),
      ],
      feet: [
        [142, 420 - jump * 1.5],
        [268, 420 - jump * 1.2],
      ],
    };
  },
  tired: (p) => {
    const breath = Math.sin(p * TURN * 1.5);
    const hip = [200, 278 + 4 * breath];
    const feet = [
      [164, 420],
      [236, 420],
    ];
    const knees = [0, 1].map(
      (i) =>
        joint(
          [hip[0] + (i ? 21 : -21), hip[1] - 2],
          feet[i],
          LENGTHS.thigh,
          LENGTHS.shin,
          FRONT.knees[i],
        )[0],
    );
    return {
      ...FRONT,
      elbows: [1, -1],
      hip,
      feet,
      tall: 0.8 + 0.02 * breath,
      nod: 32,
      eyesShut: true,
      // Hands resting just above the knees
      hands: knees.map((knee, i) =>
        between([hip[0] + (i ? 21 : -21), hip[1]], knee, 0.78),
      ),
    };
  },
  sleep: () => ({ ...MOVES.stand(), eyesShut: true }),
};

/** Seconds into each move at which it looks its best, for the still picture. */
export const PEAKS = {
  lift: 0.6,
  run: 0.07,
  walk: 0.1,
  ride: 0.2,
  yoga: 0.5,
  jacks: 0.4,
  smash: 0.74,
};

/** Every joint of the figure `p` seconds into a move. */
export function poseAt(move, p) {
  const pose = MOVES[move](p);
  const body = torso(pose);
  const solve = (roots, targets, first, second, bends) =>
    targets.map((target, i) =>
      joint(roots[i], target, first, second, bends[i]),
    );
  return {
    ...pose,
    tilt: pose.tilt || 0,
    wide: pose.wide || 1,
    tall: pose.tall || 1,
    ...body,
    arms: solve(
      body.shoulders,
      pose.hands,
      LENGTHS.upper,
      LENGTHS.fore,
      pose.elbows,
    ),
    legs: solve(body.hips, pose.feet, LENGTHS.thigh, LENGTHS.shin, pose.knees),
  };
}
