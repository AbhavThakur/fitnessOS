/** One readiness number out of 100, built from the same signals as the daily suggestion. */

import {
  average,
  computeReadinessTheme,
  computeSignals,
  dailySeries,
  todayIsoKey,
} from "./coach.js";
import { isTrainingActivity, startOfLocalDay } from "./metrics.js";

const clamp = (v, low = 0, high = 100) => Math.min(high, Math.max(low, v));

const PARTS = {
  sleep: { weight: 40, rate: (min) => clamp(((min - 240) / 210) * 100) },
  rhr: {
    weight: 20,
    needsUsual: true,
    rate: (bpm, usual) => clamp(85 - (bpm - usual) * 8, 20),
  },
  hrv: {
    weight: 20,
    needsUsual: true,
    rate: (ms, usual) => clamp(85 + (ms / usual - 1) * 200, 20),
  },
  training: {
    weight: 20,
    needsUsual: true,
    rate: (min, usual) => clamp(90 - Math.max(0, min / usual - 1.1) * 60, 30),
  },
};

export function scoreBand(score) {
  if (score == null)
    return { key: "none", label: "No score", color: "var(--text-muted)" };
  if (score >= 80)
    return { key: "ready", label: "Ready", color: "var(--accent)" };
  if (score >= 60)
    return { key: "steady", label: "Steady", color: "var(--sky)" };
  return { key: "easy", label: "Take it easy", color: "var(--amber)" };
}

const rowDay = (row) =>
  row.wellness_date || todayIsoKey(new Date(row.recorded_at));

/** Training lowers readiness, so a day is judged before its first session. */
function checkTime(date, sessions, now) {
  const key = todayIsoKey(date);
  const noon = startOfLocalDay(date);
  noon.setHours(12);
  const starts = sessions
    .map((s) => new Date(s.started_at))
    .filter((d) => todayIsoKey(d) === key);
  return new Date(Math.min(key === todayIsoKey(now) ? now : noon, ...starts));
}

export function computeScore({
  telemetry = [],
  workoutSessions = [],
  activities = [],
  date,
  now = new Date(),
}) {
  const training = [
    ...workoutSessions,
    ...activities.filter(isTrainingActivity),
  ];
  const at = checkTime(date || now, training, now);
  const day = todayIsoKey(at);
  const seen = telemetry.filter((t) => rowDay(t) <= day);
  const before = (list) => list.filter((s) => new Date(s.started_at) < at);
  const past = {
    workoutSessions: before(workoutSessions),
    activities: before(activities),
  };
  const signals = computeSignals({ ...past, telemetry: seen, now: at });

  const rated = signals
    .filter((s) => !PARTS[s.key].needsUsual || s.usual)
    .map((s) => ({ key: s.key, amount: s.amount, usual: s.usual }));
  if (!rated.some((s) => s.key !== "training")) return { score: null, signals };

  // One missing night would otherwise swing the score, so assume a usual one
  const nights = dailySeries(seen, "sleep_total_min").slice(-28);
  if (!rated.some((s) => s.key === "sleep") && nights.length >= 5)
    rated.push({ key: "sleep", amount: average(nights.map((n) => n.value)) });

  const sum = (list) => list.reduce((s, v) => s + v, 0);
  const raw =
    sum(
      rated.map(
        (s) => PARTS[s.key].rate(s.amount, s.usual) * PARTS[s.key].weight,
      ),
    ) / sum(rated.map((s) => PARTS[s.key].weight));
  const { mode } = computeReadinessTheme({
    latestTelemetry: seen[0],
    recentActivities: past.activities,
    workoutSessions: past.workoutSessions,
    signals,
    now: at,
  });
  // The number must never contradict the suggestion shown next to it
  const score = Math.round(mode === "recover" ? raw * 0.59 : Math.max(raw, 60));
  return { score, signals };
}

/** Oldest first, one entry a day, ending on `now`. */
export function scoreHistory({ days, now = new Date(), ...data }) {
  return Array.from({ length: days }, (_, i) => {
    const date = startOfLocalDay(now);
    date.setDate(date.getDate() - (days - 1 - i));
    return {
      date: todayIsoKey(date),
      value: computeScore({ ...data, date, now }).score,
    };
  });
}

/** Points above or below the average of the seven days before. */
export function scoreChange(history, dateKey) {
  const index = history.findIndex((h) => h.date === dateKey);
  const current = history[index]?.value;
  const week = history
    .slice(Math.max(0, index - 7), Math.max(0, index))
    .map((h) => h.value)
    .filter((v) => v != null);
  if (current == null || week.length < 3) return null;
  return Math.round(current - average(week));
}
