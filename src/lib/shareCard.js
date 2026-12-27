/** Draws the 9:16 progress card at a moment `t`, for the preview, the video and the picture. */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;
export const CARD_SECONDS = 5;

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

const ease = (t, from, length) => {
  const x = Math.min(1, Math.max(0, (t - from) / length));
  return 1 - (1 - x) ** 3;
};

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

export function drawCard(ctx, summary, figure, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 1100);
  sky.addColorStop(0, "#16234c");
  sky.addColorStop(1, "#4d7fc0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // The more of the days you moved, the higher the sun climbs
  const share = summary.days / summary.totalDays;
  const rise = ease(t, 0.1, 1.6);
  const sunY = 940 - (260 + share * 180) * rise;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgb(255 201 60 / 0.22)";
  ctx.beginPath();
  ctx.arc(770, sunY, 250, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffc93c";
  ctx.beginPath();
  ctx.arc(770, sunY, 196, 0, Math.PI * 2);
  ctx.fill();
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
  text(ctx, summary.title, 72, 190, 130, "#fff", 900);
  text(ctx, summary.dates, 76, 260, 46, "#d8e0f5", 600);

  hills(ctx, 800, "#2f5b86", [
    [0, 160],
    [250, 0],
    [470, 130],
    [760, 10],
    [1080, 150],
  ]);
  hills(ctx, 980, "#155844", [
    [0, 30],
    [330, 0],
    [700, 40],
    [1080, 0],
  ]);

  // One hop when the numbers have landed
  const hop =
    t > 3.2 && t < 3.8 ? Math.sin(((t - 3.2) / 0.6) * Math.PI) * 46 : 0;
  ctx.fillStyle = "rgb(6 12 28 / 0.3)";
  ctx.beginPath();
  ctx.ellipse(300, 1128, 130, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  if (figure) ctx.drawImage(figure, 100, 660 - hop, 400, 490);

  const stats = [
    [summary.workouts, summary.workouts === 1 ? "workout" : "workouts"],
    [summary.walks, summary.walks === 1 ? "walk" : "walks"],
    [hours(summary.minutes), "active"],
    [summary.km, "km"],
  ].filter(([value]) => value && value !== "0 min");
  stats.forEach(([value, label], i) => {
    const show = ease(t, 1.1 + i * 0.25, 0.7);
    const x = 72 + (i % 2) * 500;
    const y = 1300 + Math.floor(i / 2) * 170 + (1 - show) * 60;
    ctx.globalAlpha = show;
    text(ctx, `${value}`, x, y, 110, "#fff", 900);
    text(ctx, label, x + 4, y + 50, 40, "#bfe3d3", 600);
    ctx.globalAlpha = 1;
  });

  const longest = Math.max(1, ...summary.sports.map((s) => s.minutes));
  summary.sports.forEach((s, i) => {
    const y = 1620 + i * 78;
    const grow = ease(t, 2.2 + i * 0.2, 0.9);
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

  // A short burst, gone before the picture is taken
  const burst = (t - 3.2) / 1.5;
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
