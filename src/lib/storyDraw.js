/** Draws the animated person and their props on a canvas, in the figure's 400 x 460 units. */

import { between } from "./figure.js";
import { FACES, HAIR_BEHIND, KIT, SHOE, TORSOS, WAIST } from "./shapes.js";

const TURN = Math.PI * 2;

function circle(ctx, [x, y], r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TURN);
  ctx.fill();
}

function box(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function line(ctx, points, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function shape(ctx, path, fill) {
  ctx.fillStyle = fill;
  ctx.fill(new Path2D(path));
}

/** A tapered limb: two circles joined by their outer tangents. */
function limb(ctx, from, to, r1, r2, fill) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const spread = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / length)));
  const edge = (p, r, side) => [
    p[0] + r * Math.cos(angle + side * spread),
    p[1] + r * Math.sin(angle + side * spread),
  ];
  circle(ctx, from, r1, fill);
  circle(ctx, to, r2, fill);
  ctx.beginPath();
  [
    edge(from, r1, 1),
    edge(to, r2, 1),
    edge(to, r2, -1),
    edge(from, r1, -1),
  ].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
}

function leg(ctx, pose, i, look) {
  const hip = pose.hips[i];
  const [knee, ankle] = pose.legs[i];
  const skin = i ? look.skinShade : look.skin;
  limb(ctx, hip, knee, 25, 16, skin);
  limb(ctx, knee, ankle, 15, 8, skin);
  limb(
    ctx,
    between(knee, ankle, 0.16),
    between(knee, ankle, 0.58),
    16,
    10,
    skin,
  );
  limb(
    ctx,
    hip,
    between(hip, knee, look.isWoman ? 0.82 : 0.56),
    28,
    look.isWoman ? 19 : 24,
    i ? KIT.shortsShade : KIT.shorts,
  );
  ctx.save();
  ctx.translate(ankle[0], ankle[1]);
  ctx.scale(pose.facing[i], 1);
  limb(ctx, [0, -4], [0, 4], 9, 9, "#f4f6f8");
  shape(ctx, SHOE, KIT.shoe);
  box(ctx, -13, 18, 42, 6, 3, KIT.sole);
  ctx.restore();
}

function arm(ctx, pose, i, look) {
  const shoulder = [
    pose.shoulders[i][0] + (look.isWoman ? (i ? -7 : 7) * pose.wide : 0),
    pose.shoulders[i][1],
  ];
  const [elbow, hand] = pose.arms[i];
  const skin = i ? look.skinShade : look.skin;
  const slim = look.isWoman ? 3 : 0;
  limb(ctx, shoulder, elbow, 17 - slim, 12 - slim / 2, skin);
  limb(ctx, elbow, hand, 13 - slim, 8 - slim / 3, skin);
  circle(ctx, hand, 10 - slim / 2, skin);
  limb(
    ctx,
    shoulder,
    between(shoulder, elbow, look.isWoman ? 0.2 : 0.45),
    21 - slim * 1.5,
    18 - slim,
    i ? look.shirtShade : look.shirt,
  );
}

function body(ctx, pose, look) {
  const outline = TORSOS[look.isWoman ? "woman" : "man"];
  ctx.save();
  ctx.translate(pose.hip[0], pose.hip[1]);
  ctx.rotate((pose.tilt * Math.PI) / 180);
  ctx.scale(pose.wide, pose.tall);
  shape(ctx, outline.body, look.shirt);
  shape(ctx, outline.shade, look.shirtShade);
  if (look.isWoman) shape(ctx, WAIST, KIT.shorts);
  ctx.restore();
}

function inHead(ctx, pose, draw) {
  ctx.save();
  ctx.translate(pose.head[0], pose.head[1]);
  ctx.rotate((pose.tilt * Math.PI) / 180);
  draw();
  ctx.restore();
}

function hairBehind(ctx, pose, look) {
  inHead(ctx, pose, () => {
    if (look.hairStyle === "bun") circle(ctx, [0, -43], 15, look.hair);
    else if (HAIR_BEHIND[look.hairStyle])
      shape(ctx, HAIR_BEHIND[look.hairStyle], look.hair);
  });
}

function head(ctx, pose, look) {
  const slim = look.isWoman ? 2 : 0;
  limb(
    ctx,
    between(pose.neck, pose.head, 0.4),
    pose.neck,
    12 - slim,
    14 - slim,
    look.skinShade,
  );
  inHead(ctx, pose, () => {
    shape(ctx, FACES[look.isWoman ? "woman" : "man"], look.skin);
    ctx.globalAlpha *= 0.55;
    shape(ctx, FACES.shade, look.skinShade);
    ctx.globalAlpha /= 0.55;
    if (look.beard) shape(ctx, FACES.beard, look.hair);
    shape(ctx, FACES.fringe, look.hair);
    if (pose.eyesShut)
      for (const x of [-9, 9])
        line(
          ctx,
          [
            [x - 5, -4],
            [x, -1],
            [x + 5, -4],
          ],
          "#1d1613",
          2.8,
        );
  });
}

function barbell(ctx, pose) {
  const y = pose.arms[0][1][1];
  box(ctx, 34, y - 4, 332, 8, 4, "#dfe5ec");
  for (const side of [-1, 1]) {
    let at = 200 + side * 126;
    for (const [fill, width, height] of [
      ["#d9372c", 17, 118],
      ["#2459b8", 15, 118],
      ["#f0b323", 12, 90],
    ]) {
      box(
        ctx,
        side > 0 ? at : at - width,
        y - height / 2,
        width,
        height,
        5,
        fill,
      );
      at += side * (width + 2);
    }
  }
}

function racket(ctx, pose) {
  const hand = pose.arms[1][1];
  const rad = (pose.swing * Math.PI) / 180;
  const along = (length) => [
    hand[0] + length * Math.cos(rad),
    hand[1] + length * Math.sin(rad),
  ];
  line(ctx, [hand, along(56)], "#1d2433", 7);
  ctx.save();
  ctx.translate(...along(92));
  ctx.rotate(rad);
  ctx.fillStyle = "rgb(255 255 255 / 0.3)";
  ctx.strokeStyle = "#e2503a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 40, 30, 0, 0, TURN);
  ctx.fill();
  ctx.stroke();
  for (const d of [-16, 0, 16]) {
    line(
      ctx,
      [
        [d, -27],
        [d, 27],
      ],
      "#fff",
      1.4,
    );
    line(
      ctx,
      [
        [-36, d],
        [36, d],
      ],
      "#fff",
      1.4,
    );
  }
  ctx.restore();
}

/** The shuttle drops in, is hit at the top of the jump and flies off. */
function shuttle(ctx, pose) {
  const hitAt = 0.53;
  const hit = [226, -112];
  const c = pose.cycle;
  if (c > 0.82) return;
  const before = c < hitAt;
  const k = before ? c / hitAt : (c - hitAt) / (0.82 - hitAt);
  const from = before ? [-40, -150] : hit;
  const to = before ? hit : [-330, 260];
  const at = between(from, to, k);
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]) + Math.PI / 2);
  shape(ctx, "M-17 30 L17 30 L8 -2 L-8 -2Z", "#fff");
  shape(ctx, "M-9 -2 Q0 -22 9 -2Z", "#e2503a");
  ctx.restore();
  if (c >= hitAt && c < hitAt + 0.12)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TURN;
      const ray = (r) => [hit[0] + r * Math.cos(a), hit[1] + r * Math.sin(a)];
      line(ctx, [ray(22), ray(48)], "#ffe08a", 6);
    }
}

function bike(ctx, pose) {
  const [rear, front] = [
    [92, 388],
    [308, 388],
  ];
  for (const hub of [rear, front]) {
    ctx.strokeStyle = "#e8eef4";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(hub[0], hub[1], 56, 0, TURN);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = pose.crank * 1.6 + (i / 6) * TURN;
      line(
        ctx,
        [hub, [hub[0] + 52 * Math.cos(a), hub[1] + 52 * Math.sin(a)]],
        "rgb(232 238 244 / 0.55)",
        2,
      );
    }
  }
  const crank = [196, 372];
  const seat = [164, 282];
  const bars = [280, 270];
  line(ctx, [rear, crank, seat, rear], "#e2503a", 10);
  line(ctx, [seat, [268, 296], crank], "#e2503a", 10);
  line(ctx, [front, [268, 296], bars, [286, 252]], "#e2503a", 10);
  box(ctx, 142, 270, 46, 12, 6, "#1d2433");
}

/** Things that stream past, so running reads as moving forward. */
function road(ctx, t, speed) {
  ctx.fillStyle = "rgb(255 255 255 / 0.5)";
  for (let i = 0; i < 5; i++) {
    const x = 470 - ((t * speed + i * 120) % 600);
    ctx.fillRect(x, 450, 56, 7);
  }
}

function sweat(ctx, pose, p) {
  for (let i = 0; i < 3; i++) {
    const k = (p * 1.3 + i / 3) % 1;
    const side = i % 2 ? 1 : -1;
    ctx.globalAlpha = 1 - k;
    ctx.save();
    ctx.translate(
      pose.head[0] + side * (34 + 14 * k),
      pose.head[1] - 14 + 70 * k,
    );
    shape(ctx, "M0 -11 Q9 2 0 8 Q-9 2 0 -11Z", "#aee2ff");
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function shadow(ctx, width) {
  ctx.fillStyle = "rgb(6 12 28 / 0.32)";
  ctx.beginPath();
  ctx.ellipse(200, 446, width, 13, 0, 0, TURN);
  ctx.fill();
}

function person(ctx, pose, look, { overBody = () => {}, hasArms = true } = {}) {
  hairBehind(ctx, pose, look);
  leg(ctx, pose, 1, look);
  leg(ctx, pose, 0, look);
  body(ctx, pose, look);
  overBody();
  head(ctx, pose, look);
  if (!hasArms) return;
  arm(ctx, pose, 1, look);
  arm(ctx, pose, 0, look);
}

/** Lying on a pillow under a blanket, head to the left. */
function asleep(ctx, pose, look, p) {
  shadow(ctx, 240);
  box(ctx, -52, 366, 150, 78, 34, "#e9edfa");
  ctx.save();
  // Turns the standing figure onto its side, resting on the ground line
  ctx.translate(200, 384);
  ctx.rotate(-Math.PI / 2);
  ctx.translate(-200, -236);
  // The arms are under the blanket
  person(ctx, pose, look, { hasArms: false });
  ctx.restore();
  const breath = Math.sin(p * 3.4) * 5;
  box(ctx, 118, 312 - breath, 318, 132 + breath, 48, "#6d5bd0");
  box(ctx, 118, 312 - breath, 44, 132 + breath, 22, "#b9a4ff");
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  for (let i = 0; i < 3; i++) {
    const k = (p * 0.6 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.font = `900 ${28 + 34 * k}px Archivo, sans-serif`;
    ctx.fillText("z", 80 + 110 * k, 300 - 190 * k);
  }
  ctx.globalAlpha = 1;
}

/** `p` is the time spent in the move; `t` keeps the road moving. */
export function drawMove(ctx, move, pose, look, p, t) {
  if (move === "sleep") return asleep(ctx, pose, look, p);
  if (move === "run") road(ctx, t, 520);
  if (move === "walk") road(ctx, t, 180);
  if (move === "ride") road(ctx, t, 460);
  shadow(ctx, move === "smash" ? 132 - (244 - pose.hip[1]) : 132);
  if (move === "ride") bike(ctx, pose);
  person(ctx, pose, look, {
    overBody: () => move === "lift" && barbell(ctx, pose),
  });
  // The hands close over the bar
  if (move === "lift")
    for (const i of [0, 1])
      circle(ctx, pose.arms[i][1], 11, i ? look.skinShade : look.skin);
  if (move === "smash") {
    racket(ctx, pose);
    shuttle(ctx, pose);
  }
  if (move === "tired") sweat(ctx, pose, p);
}
