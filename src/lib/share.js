/** What goes on the shareable card. Weight, sleep and heart rate are left out on purpose. */

import { getActivityMeta } from "../data/defaults.js";
import {
  isTrainingActivity,
  startOfLocalDay,
  startOfLocalMonth,
  startOfLocalWeek,
} from "./metrics.js";

export const PERIODS = [
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
];

const shortDate = (d) =>
  d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function shareSummary({
  period,
  now = new Date(),
  weekStartsOn = "monday",
  workoutSessions = [],
  activities = [],
  customTypes = [],
}) {
  const start =
    period === "week"
      ? startOfLocalWeek(now, weekStartsOn)
      : period === "month"
        ? startOfLocalMonth(now)
        : new Date(now.getFullYear(), 0, 1);

  // Walks count here; the watch's few-minute recordings do not
  const items = [
    ...workoutSessions.map((w) => ({ ...w, activity_type: "gym" })),
    ...activities,
  ].filter((t) => {
    const at = new Date(t.started_at);
    return (
      at >= start &&
      at <= now &&
      (t.activity_type === "walking" || isTrainingActivity(t))
    );
  });
  if (items.length === 0) return null;

  const sports = new Map();
  for (const t of items)
    sports.set(
      t.activity_type,
      (sports.get(t.activity_type) || 0) + (Number(t.duration_sec) || 0) / 60,
    );
  const walks = items.filter((t) => t.activity_type === "walking").length;

  return {
    period,
    title:
      period === "week"
        ? "My week"
        : period === "month"
          ? `My ${now.toLocaleDateString(undefined, { month: "long" })}`
          : `My ${now.getFullYear()}`,
    dates: `${shortDate(start)} to ${shortDate(now)}`,
    days: new Set(items.map((t) => new Date(t.started_at).toDateString())).size,
    totalDays: Math.round((startOfLocalDay(now) - start) / 86400000) + 1,
    workouts: items.length - walks,
    walks,
    minutes: Math.round([...sports.values()].reduce((s, m) => s + m, 0)),
    km: Math.round(items.reduce((s, t) => s + (Number(t.distance_km) || 0), 0)),
    sports: [...sports.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([type, minutes]) => ({
        type,
        label: getActivityMeta(type, customTypes).label,
        minutes: Math.round(minutes),
      })),
  };
}
