/** Draws the 9:16 progress card at a moment `t`; without one it draws the still picture. */

import {
  moveFor,
  PEAKS,
  poseAt,
  sceneAt,
  STORY_SECONDS,
  storyboard,
} from "./story.js";
import { drawMove } from "./storyDraw.js";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;
export const CARD_SECONDS = STORY_SECONDS;

// The sky over one day: second, top and bottom colour
const SKY = [
  [0, "#16234c", "#4d7fc0"],
  [2.5, "#2558a8", "#86bdea"],
  [5.2, "#3b2f6e", "#e9805a"],
  [6.5, "#0b1236", "#2a3a72"],
  [STORY_SECONDS, "#070d26", "#1f2c5c"],
];
// Where the figure's 400 x 460 units land on the card
const SCALE = 1.25;
const FIGURE_X = 340 - 200 * SCALE;
const FIGURE_Y = 1168 - 446 * SCALE;

const SPORT_COLOURS = {
  gym: "#7db0ff",
  badminton: "#5ed3a0",
  trekking: "#ffa066",
  running: "#66d3e8",
  walking: "#b0bcd6",
  cycling: "#b9a4ff",
  swimming: "#56c8e0",
  yoga: "#ffa0c6",
};
const CONFETTI = ["#ffc93c", "#ff8fb8", "#7ee2ae", "#82c6ff", "#ffffff"];

const clamp = (v) => Math.min(1, Math.max(0, v));

/** A fixed scatter from 0 to 1, so the stars stay put between frames. */
const scatter = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

const ease = (t, from, length) => 1 - (1 - clamp((t - from) / length)) ** 3;

function mix(a, b, k) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2]
    .map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * k))
    .join(" ")})`;
}

function skyAt(t) {
  const next = Math.max(
    1,
    SKY.findIndex(([at]) => at >= t),
  );
  const [from, top, bottom] = SKY[next - 1];
  const [to, nextTop, nextBottom] = SKY[next];
  const k = clamp((t - from) / (to - from));
  return [mix(top, nextTop, k), mix(bottom, nextBottom, k)];
}

function text(ctx, value, x, y, size, colour = "#fff", weight = 800) {
  ctx.font = `${weight} ${size}px Archivo, sans-serif`;
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function hills(ctx, top, colour, points) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, CARD_HEIGHT);
  points.forEach(([x, y]) => ctx.lineTo(x, top + y));
  ctx.lineTo(CARD_WIDTH, CARD_HEIGHT);
  ctx.fill();
}

const hours = (minutes) =>
  minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`;

// What the figure says in each scene
const LINES = {
  lift: "Light weight!",
  run: "Still running",
  walk: "Step by step",
  ride: "No brakes",
  yoga: "Inner peace",
  jacks: "All warmed up",
  smash: "Smash!",
  tired: "Send snacks",
  sleep: "Gains loading",
};

/** A speech bubble to the right of the figure, popping in with its scene. */
function bubble(ctx, line, grow) {
  ctx.save();
  ctx.translate(668, 950);
  ctx.scale(grow, grow);
  ctx.font = "800 46px Archivo, sans-serif";
  const width = ctx.measureText(line).width + 64;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(0, -46, width, 92, 46);
  ctx.fill();
  // Filled on its own, or the overlap would leave a hole
  ctx.beginPath();
  ctx.moveTo(6, -14);
  ctx.lineTo(-30, 26);
  ctx.lineTo(30, 24);
  ctx.fill();
  ctx.textAlign = "left";
  text(ctx, line, 32, 17, 46, "#14213d");
  ctx.restore();
}

/** Which days of this week had exercise. */
function weekStrip(ctx, week, clock) {
  ctx.textAlign = "center";
  week.forEach((day, i) => {
    const x = 106 + i * 68;
    const show = ease(clock, 0.3 + i * 0.12, 0.4);
    ctx.globalAlpha = day.isAhead ? 0.4 : 1;
    ctx.beginPath();
    ctx.arc(x, 336, 28, 0, Math.PI * 2);
    ctx.strokeStyle = "rgb(255 255 255 / 0.55)";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (day.moved) {
      ctx.beginPath();
      ctx.arc(x, 336, 30 * show, 0, Math.PI * 2);
      ctx.fillStyle = "#ffc93c";
      ctx.fill();
    }
    text(ctx, day.letter, x, 347, 30, day.moved ? "#14213d" : "#fff", 800);
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = "left";
}

function streakPill(ctx, streak, y) {
  const line = `${streak} weeks on target`;
  ctx.font = "800 34px Archivo, sans-serif";
  ctx.fillStyle = "rgb(255 255 255 / 0.16)";
  ctx.beginPath();
  ctx.roundRect(72, y, ctx.measureText(line).width + 52, 60, 30);
  ctx.fill();
  text(ctx, line, 98, y + 42, 34, "#ffe29a");
}

/** The figure acting out the day, or at the best moment of the top sport. */
function actor(ctx, summary, look, t) {
  const isStill = t == null;
  const scene = isStill
    ? null
    : sceneAt(storyboard(summary.sports.map((s) => s.type)), t);
  const move = isStill ? moveFor(summary.sports[0].type) : scene.move;
  const p = isStill ? PEAKS[move] : t - scene.from;
  // A small pop marks each change of scene
  const pop = isStill ? 1 : 0.92 + 0.08 * ease(p, 0, 0.25);
  ctx.save();
  ctx.translate(FIGURE_X, FIGURE_Y);
  ctx.scale(SCALE, SCALE);
  ctx.translate(200, 446);
  ctx.scale(pop, pop);
  ctx.translate(-200, -446);
  drawMove(ctx, move, poseAt(move, p), look, p, isStill ? p : t);
  ctx.restore();
  bubble(ctx, LINES[move], isStill ? 1 : ease(p, 0.15, 0.3));
}

export function drawCard(ctx, summary, look, t) {
  const clock = t ?? CARD_SECONDS;
  const day = t ?? 1.4;
  const night = clamp((day - 5.4) / 1.1);
  const [skyTop, skyBottom] = skyAt(day);
  const sky = ctx.createLinearGradient(0, 0, 0, 1100);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  ctx.fillStyle = "#fff";
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(clock * 2 + i)));
    ctx.fillRect(scatter(i + 1) * 1064, 290 + scatter(i + 99) * 560, 6, 6);
  }
  ctx.globalAlpha = 1;

  // The more of the days you moved, the higher the sun climbs; at night it is the moon
  const share = summary.days / summary.totalDays;
  const rise = ease(clock, 0.1, 1.6);
  const sunY = 940 - (260 + share * 180) * rise;
  const sun = mix("#ffc93c", "#e9edfa", night);
  ctx.textAlign = "center";
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(770, sunY, 250, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(770, sunY, 196, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgb(120 130 170 / ${0.25 * night})`;
  for (const [dx, dy, r] of [
    [-96, -104, 30],
    [104, -66, 20],
    [-132, 40, 16],
  ]) {
    ctx.beginPath();
    ctx.arc(770 + dx, sunY + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  text(
    ctx,
    `${Math.round(summary.days * rise)}`,
    770,
    sunY + 30,
    170,
    "#14213d",
    900,
  );
  text(
    ctx,
    summary.days === 1 ? "day moving" : "days moving",
    770,
    sunY + 100,
    44,
    "#14213d",
    700,
  );

  ctx.textAlign = "left";
  // A long name shrinks to stay on the card
  ctx.font = "900 130px Archivo, sans-serif";
  const fit = Math.min(1, 930 / ctx.measureText(summary.title).width);
  text(ctx, summary.title, 72, 190, 130 * fit, "#fff", 900);
  text(ctx, summary.dates, 76, 260, 46, "#d8e0f5", 600);

  hills(ctx, 800, mix("#2f5b86", "#18274f", night), [
    [0, 160],
    [250, 0],
    [470, 130],
    [760, 10],
    [1080, 150],
  ]);
  hills(ctx, 980, mix("#155844", "#0e2f36", night), [
    [0, 30],
    [330, 0],
    [700, 40],
    [1080, 0],
  ]);

  actor(ctx, summary, look, t);
  ctx.textAlign = "left";
  if (summary.week) weekStrip(ctx, summary.week, clock);
  if (summary.streak > 1)
    streakPill(ctx, summary.streak, summary.week ? 390 : 300);

  const stats = [
    [summary.workouts, summary.workouts === 1 ? "workout" : "workouts"],
    [summary.walks, summary.walks === 1 ? "walk" : "walks"],
    [hours(summary.minutes), "active"],
    [summary.km, "km"],
  ].filter(([value]) => value && value !== "0 min");
  stats.forEach(([value, label], i) => {
    const show = ease(clock, 1.1 + i * 0.25, 0.7);
    const x = 72 + (i % 2) * 500;
    const y = 1300 + Math.floor(i / 2) * 170 + (1 - show) * 60;
    ctx.globalAlpha = show;
    text(ctx, `${value}`, x, y, 110, "#fff", 900);
    text(ctx, label, x + 4, y + 50, 40, "#bfe3d3", 600);
    ctx.globalAlpha = 1;
  });

  ctx.globalAlpha = ease(clock, 2, 0.7);
  text(
    ctx,
    `Longest session: ${summary.longest.minutes} min of ${summary.longest.label.toLowerCase()}`,
    76,
    1576,
    38,
    "#ffe29a",
    700,
  );
  ctx.globalAlpha = 1;

  const longest = Math.max(1, ...summary.sports.map((s) => s.minutes));
  summary.sports.forEach((s, i) => {
    const y = 1620 + i * 78;
    const grow = ease(clock, 2.2 + i * 0.2, 0.9);
    text(ctx, s.label, 72, y + 34, 38, "#fff", 700);
    ctx.fillStyle = "rgb(255 255 255 / 0.14)";
    ctx.beginPath();
    ctx.roundRect(400, y, 608, 44, 22);
    ctx.fill();
    ctx.fillStyle = SPORT_COLOURS[s.type] || "#d6b1ff";
    ctx.beginPath();
    ctx.roundRect(
      400,
      y,
      Math.max(44, (608 * s.minutes) / longest) * grow,
      44,
      22,
    );
    ctx.fill();
  });

  ctx.textAlign = "center";
  text(ctx, "fitnessOS", CARD_WIDTH / 2, 1878, 40, "#bfe3d3", 800);
  ctx.textAlign = "left";

  // A short burst once the numbers have landed
  const burst = (clock - 3.2) / 1.5;
  if (burst > 0 && burst < 1)
    for (let i = 0; i < 60; i++) {
      const angle = i * 2.4;
      const reach = (180 + ((i * 53) % 420)) * ease(burst, 0, 1);
      ctx.globalAlpha = 1 - burst;
      ctx.fillStyle = CONFETTI[i % CONFETTI.length];
      ctx.fillRect(
        770 + Math.cos(angle) * reach,
        sunY + Math.sin(angle) * reach + burst * burst * 500,
        18,
        10,
      );
      ctx.globalAlpha = 1;
    }
}
