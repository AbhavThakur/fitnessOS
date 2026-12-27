/** Daily series for the Overview trend chart. */

import { average, dailySeries, todayIsoKey } from "./coach.js";
import {
  formatDuration,
  isTrainingActivity,
  startOfLocalDay,
} from "./metrics.js";

export const TREND_METRICS = {
  readiness: {
    label: "Readiness",
    color: "var(--accent)",
    format: (v) => String(Math.round(v)),
    better: 1,
  },
  sleep: {
    label: "Sleep",
    field: "sleep_total_min",
    color: "var(--sky)",
    format: (v) => formatDuration(v * 60),
    better: 1,
  },
  training: {
    label: "Training",
    color: "var(--amber)",
    format: (v) => formatDuration(v * 60),
    better: 0,
    isTotal: true,
  },
  rhr: {
    label: "Resting pulse",
    field: "resting_hr",
    color: "var(--danger)",
    format: (v) => `${Math.round(v)} bpm`,
    better: -1,
  },
};

const sum = (values) => values.reduce((s, v) => s + v, 0);

export function buildTrend({
  metric,
  days,
  telemetry = [],
  workoutSessions = [],
  activities = [],
  scores = [],
  now = new Date(),
}) {
  const { field, isTotal } = TREND_METRICS[metric];
  const byDay = new Map();
  let firstDay = null;

  if (metric === "training") {
    for (const s of [
      ...workoutSessions,
      ...activities.filter(isTrainingActivity),
    ]) {
      const key = todayIsoKey(new Date(s.started_at));
      if (!firstDay || key < firstDay) firstDay = key;
      byDay.set(
        key,
        (byDay.get(key) || 0) + (Number(s.duration_sec) || 0) / 60,
      );
    }
  } else {
    const series =
      metric === "readiness" ? scores : dailySeries(telemetry, field);
    for (const p of series) if (p.value != null) byDay.set(p.date, p.value);
  }

  // A rest day is a real zero, but only once tracking has started
  const valueOn = (key) =>
    byDay.get(key) ??
    (metric === "training" && firstDay && key >= firstDay ? 0 : null);
  const all = Array.from({ length: days * 2 }, (_, i) => {
    const date = startOfLocalDay(now);
    date.setDate(date.getDate() - (days * 2 - 1 - i));
    const key = todayIsoKey(date);
    return {
      date: key,
      label: date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      value: valueOn(key),
    };
  });

  const points = all.slice(days);
  const known = (list) => list.map((p) => p.value).filter((v) => v != null);
  const current = known(points);
  const previous = known(all.slice(0, days));
  const summarise = isTotal ? sum : average;
  const enough = isTotal ? days : Math.max(3, days / 3);

  return {
    points,
    recorded: current.length,
    summary: current.length > 0 ? summarise(current) : null,
    change:
      current.length >= enough && previous.length >= enough
        ? summarise(current) - summarise(previous)
        : null,
  };
}

/** Weeks in a row on target. The running week only counts once it is reached. */
export function countWeekStreak(history = []) {
  const weeks = history.filter((w) => w.tracked);
  if (weeks.length > 0 && !weeks.at(-1).hit) weeks.pop();
  const lastMiss = weeks.findLastIndex((w) => !w.hit);
  return weeks.length - 1 - lastMiss;
}
