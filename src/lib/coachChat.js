/** Answers worked out on the device, and the numbers an outside assistant may be given. */

import { getActivityMeta } from "../data/defaults.js";
import { average, computeFitness, dailySeries, todayIsoKey } from "./coach.js";
import { evaluateGoal, formatDuration, isTrainingActivity } from "./metrics.js";

export const COACH_QUESTIONS = [
  { key: "today", label: "What should I do today?" },
  { key: "tired", label: "Why am I tired?" },
  { key: "fitter", label: "Am I getting fitter?" },
  { key: "sleep", label: "Am I sleeping enough?" },
  { key: "goals", label: "Am I on track?" },
];

const daysAgoKey = (days, now) => {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return todayIsoKey(d);
};

const lastWeek = (telemetry, field, now) =>
  dailySeries(telemetry, field)
    .filter((p) => p.date > daysAgoKey(7, now))
    .map((p) => p.value);

export function answerQuestion(
  key,
  {
    plan,
    signals = [],
    telemetry = [],
    goals = [],
    goalContext = {},
    now = new Date(),
  },
) {
  if (key === "today") return `${plan.title}. ${plan.detail}`;

  if (key === "tired") {
    const reasons = signals.filter((s) => s.status === "watch");
    if (reasons.length === 0)
      return "Nothing in your watch numbers points to tiredness. If you still feel it, look at food, water, stress and how well you slept.";
    return `Your numbers show ${reasons.length === 1 ? "one likely reason" : `${reasons.length} likely reasons`}:\n${reasons.map((s) => `• ${s.text}.`).join("\n")}\nAn easy day and an early night usually help. If it lasts more than a week or you feel ill, see a doctor.`;
  }

  if (key === "fitter") {
    const fitness = computeFitness(telemetry, now);
    if (!fitness)
      return "I need a few weeks of watch data before I can tell. Keep wearing the watch when you train.";
    const start = fitness.fitness - fitness.change;
    const trend =
      fitness.change == null
        ? "I need four weeks of data to show a trend."
        : start < 5
          ? `Your fitness score is ${fitness.fitness} and rising, but your tracking is new, so it is too early to be sure. Ask me again in a few weeks.`
          : fitness.change > 0
            ? `Yes. Your fitness score went from ${start} to ${fitness.fitness} in four weeks.`
            : fitness.change < 0
              ? `Not right now. Your fitness score went from ${start} to ${fitness.fitness} in four weeks, because you trained less.`
              : `You are holding steady at ${fitness.fitness}.`;
    return `${trend} ${fitness.text}`;
  }

  if (key === "sleep") {
    const nights = lastWeek(telemetry, "sleep_total_min", now);
    if (nights.length < 2)
      return "I don't have enough nights yet. Wear your watch to bed for a few days.";
    const mean = average(nights);
    const good = nights.filter((n) => n >= 420).length;
    return `You averaged ${formatDuration(mean * 60)} over the last ${nights.length} nights, with 7 hours or more on ${good} of them. ${mean >= 420 ? "That is enough for most people. Keep it up." : `Going to bed ${Math.ceil((420 - mean) / 15) * 15} minutes earlier would get you to 7 hours.`}`;
  }

  const active = goals.filter((g) => g.status === "active");
  if (active.length === 0)
    return "You have no goals yet. Add one in Goals and I will track it for you.";
  return active
    .map((g) => {
      const { met, current } = evaluateGoal(g, goalContext);
      const progress =
        current == null
          ? "no data yet"
          : `${current} now, goal ${Number(g.target_value)} ${g.unit}`;
      return `${met ? "✓" : "•"} ${g.title}: ${progress}`;
    })
    .join("\n");
}

/** Everything an outside assistant gets. Names, email, notes, titles and routes are left out. */
export function buildCoachFacts({
  profile,
  plan,
  signals = [],
  telemetry = [],
  workoutSessions = [],
  activities = [],
  bodyScans = [],
  goals = [],
  goalContext = {},
  exerciseRecords = [],
  now = new Date(),
}) {
  const since = new Date(now.getTime() - 28 * 86400000);
  const day = (iso) => todayIsoKey(new Date(iso));
  const sessions = [
    ...workoutSessions.map((w) => ({ ...w, activity_type: "gym" })),
    ...activities.filter(isTrainingActivity),
  ]
    .filter((s) => new Date(s.started_at) >= since)
    .sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
  const fitness = computeFitness(telemetry, now);
  const nights = telemetry
    .filter((t) => t.wellness_date && t.wellness_date > daysAgoKey(14, now))
    .sort((a, b) => b.wellness_date.localeCompare(a.wellness_date));
  const age = profile?.birth_year
    ? now.getFullYear() - profile.birth_year
    : null;

  const lines = [
    `Today: ${todayIsoKey(now)}`,
    `Person: ${[age && `about ${age} years old`, profile?.sex, profile?.height_cm && `${profile.height_cm} cm`].filter(Boolean).join(", ")}`,
    `App's suggestion today: ${plan.title}. ${plan.detail}`,
    "",
    "Compared with own normal:",
    ...signals.map(
      (s) =>
        `- ${s.label}: ${s.value}${s.normal ? ` (normal ${s.normal})` : ""}. ${s.text}`,
    ),
    fitness &&
      `- Fitness ${fitness.fitness}, fatigue ${fitness.fatigue}${fitness.change == null ? "" : `, fitness change in 4 weeks ${fitness.change}`}`,
    "",
    "Goals:",
    ...goals
      .filter((g) => g.status === "active")
      .map((g) => {
        const { current } = evaluateGoal(g, goalContext);
        return `- ${g.activity_type || g.metric} ${g.metric} ${g.direction === "at_most" ? "at most" : "at least"} ${Number(g.target_value)} ${g.unit} (${g.period}), now ${current ?? "unknown"}`;
      }),
    "",
    "Training, last 28 days:",
    ...sessions.map((s) =>
      [
        `- ${day(s.started_at)} ${getActivityMeta(s.activity_type).label}`,
        `${Math.round((Number(s.duration_sec) || 0) / 60)} min`,
        s.avg_hr && `average heart rate ${s.avg_hr}`,
        s.peak_hr && `highest ${s.peak_hr}`,
        s.distance_km && `${s.distance_km} km`,
        Number(s.total_volume_kg) > 0 && `${s.total_volume_kg} kg lifted`,
      ]
        .filter(Boolean)
        .join(", "),
    ),
    "",
    "Nights, last 14 days:",
    ...nights.map(
      (n) =>
        `- ${n.wellness_date}: sleep ${n.sleep_total_min ?? "?"} min, resting heart rate ${n.resting_hr ?? "?"}, HRV ${n.hrv ?? "?"}`,
    ),
    "",
    "Body checks, newest first:",
    ...[...bodyScans]
      .sort((a, b) => new Date(b.measured_at) - new Date(a.measured_at))
      .slice(0, 4)
      .map(
        (s) =>
          `- ${day(s.measured_at)}: ${s.weight_kg} kg${s.body_fat_pct == null ? "" : `, body fat ${s.body_fat_pct}%`}${s.skeletal_muscle_kg == null ? "" : `, muscle ${s.skeletal_muscle_kg} kg`}`,
      ),
    "",
    "Best lifts:",
    ...exerciseRecords
      .slice(0, 6)
      .map((r) => `- ${r.name}: ${r.weight_kg} kg x ${r.reps}`),
  ];
  return lines.filter((l) => l !== null && l !== false).join("\n");
}
