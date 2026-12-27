/** Week and month recaps as a few short slides that anyone can read. */

import { getActivityMeta } from "../data/defaults.js";
import {
  average,
  buildWeeklyReview,
  dailySeries,
  todayIsoKey,
} from "./coach.js";
import {
  formatDuration,
  isTrainingActivity,
  isWithinRange,
  startOfLocalDay,
  startOfLocalMonth,
  startOfLocalWeek,
} from "./metrics.js";

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The period so far and the same days before it; on its first day, the last full one. */
export function recapRange(period, now = new Date(), weekStartsOn = "monday") {
  const today = startOfLocalDay(now).getTime();
  if (period === "week") {
    const thisWeek = startOfLocalWeek(now, weekStartsOn);
    const isFirstDay = thisWeek.getTime() === today;
    const start = isFirstDay ? addDays(thisWeek, -7) : thisWeek;
    const end = isFirstDay ? thisWeek : new Date(now);
    return {
      start,
      end,
      prevStart: addDays(start, -7),
      prevEnd: addDays(end, -7),
    };
  }
  const thisMonth = startOfLocalMonth(now);
  const monthBefore = (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const isFirstDay = thisMonth.getTime() === today;
  const start = isFirstDay ? monthBefore(thisMonth) : thisMonth;
  const end = isFirstDay ? thisMonth : new Date(now);
  const prevStart = monthBefore(start);
  const sameLength = new Date(prevStart.getTime() + (end - start));
  return {
    start,
    end,
    prevStart,
    prevEnd: isFirstDay || sameLength > start ? start : sameLength,
  };
}

export function buildRecap({
  period,
  workoutSessions = [],
  activities = [],
  telemetry = [],
  customTypes = [],
  gymTarget = 3,
  weekStartsOn = "monday",
  now = new Date(),
}) {
  const { start, end, prevStart, prevEnd } = recapRange(
    period,
    now,
    weekStartsOn,
  );
  const training = [
    ...workoutSessions.map((w) => ({ ...w, activity_type: "gym" })),
    ...activities.filter(isTrainingActivity),
  ];
  const minutesOf = (list) =>
    list.reduce((s, t) => s + (Number(t.duration_sec) || 0), 0) / 60;
  const between = (from, to) =>
    training.filter((t) => isWithinRange(t.started_at, from, to));
  const daily = (field, from, to) => {
    const last = todayIsoKey(new Date(to.getTime() - 1));
    return dailySeries(telemetry, field)
      .filter((p) => p.date >= todayIsoKey(from) && p.date <= last)
      .map((p) => p.value);
  };

  const done = between(start, end);
  if (done.length === 0) return null;
  const minutes = minutesOf(done);
  const hasHistory = training.some((t) => new Date(t.started_at) < prevStart);
  const before = hasHistory ? minutesOf(between(prevStart, prevEnd)) : null;
  const word = period === "week" ? "week" : "month";
  const isRunning = end.getTime() === new Date(now).getTime();
  const title =
    period === "month"
      ? start.toLocaleDateString(undefined, { month: "long" })
      : isRunning
        ? "Your week"
        : "Last week";
  const activeDays = new Set(
    done.map((t) => new Date(t.started_at).toDateString()),
  ).size;

  const slides = [
    {
      id: "count",
      kicker: isRunning ? `${title} so far` : title,
      value: plural(done.length, "workout"),
      text: `You moved on ${plural(activeDays, "day")}. Every one of them counts.`,
    },
  ];

  let timeText = `That is time you gave to yourself this ${word}.`;
  if (before != null && Math.abs(minutes - before) >= 15)
    timeText = `${formatDuration(Math.abs(minutes - before) * 60)} ${minutes > before ? "more" : "less"} than the same days last ${word}.`;
  if (minutes >= 180)
    timeText += ` It is about ${Math.round(minutes / 90)} football matches long.`;
  slides.push({
    id: "time",
    kicker: "Time you were active",
    value: formatDuration(minutes * 60),
    text: timeText,
  });

  const bySport = new Map();
  for (const t of done)
    bySport.set(t.activity_type, [...(bySport.get(t.activity_type) || []), t]);
  const bars = [...bySport.entries()]
    .map(([type, list]) => {
      const meta = getActivityMeta(type, customTypes);
      return {
        label: meta.label,
        emoji: meta.emoji,
        color: meta.color,
        count: list.length,
        minutes: minutesOf(list),
      };
    })
    .sort((a, b) => b.minutes - a.minutes);
  const isEven = bars.length > 1 && bars[1].minutes > bars[0].minutes * 0.85;
  slides.push({
    id: "sports",
    kicker: "Where the time went",
    value:
      bars.length === 1
        ? `All ${bars[0].label}`
        : isEven
          ? "A good mix"
          : `Mostly ${bars[0].label}`,
    text: null,
    bars,
  });

  const hardest = done
    .filter((t) => t.avg_hr && (Number(t.duration_sec) || 0) >= 1200)
    .sort((a, b) => b.avg_hr - a.avg_hr)[0];
  if (hardest) {
    const day = new Date(hardest.started_at).toLocaleDateString(
      undefined,
      period === "week"
        ? { weekday: "long" }
        : { month: "short", day: "numeric" },
    );
    slides.push({
      id: "hardest",
      kicker: "Your toughest session",
      value: `${getActivityMeta(hardest.activity_type, customTypes).label}, ${day}`,
      text: `Your heart averaged ${hardest.avg_hr} beats a minute for ${formatDuration(hardest.duration_sec)}.`,
    });
  }

  const nights = daily("sleep_total_min", start, end);
  const sleep = nights.length >= 2 ? average(nights) : null;
  if (sleep != null) {
    const enough = nights.filter((n) => n >= 420).length;
    slides.push({
      id: "sleep",
      kicker: "Sleep a night",
      value: formatDuration(sleep * 60),
      text: `You got 7 hours or more on ${enough} of ${plural(nights.length, "recorded night")}. Sleep is when your body gets stronger.`,
    });
  }

  const pulse = daily("resting_hr", start, end);
  const pulseBefore = daily("resting_hr", prevStart, prevEnd);
  if (pulse.length >= 2 && pulseBefore.length >= 2) {
    const diff = Math.round(average(pulse) - average(pulseBefore));
    slides.push({
      id: "pulse",
      kicker: "Your heart at rest",
      value: `${Math.round(average(pulse))} bpm`,
      text:
        Math.abs(diff) < 3
          ? `About the same as last ${word}. Steady is good.`
          : diff < 0
            ? `${-diff} lower than last ${word}. A calmer heart usually means you are rested and getting fitter.`
            : `${diff} higher than last ${word}. That often means your body wants more rest.`,
    });
  }

  let focus;
  if (period === "week") {
    focus = buildWeeklyReview({
      workoutSessions,
      activities,
      telemetry,
      gymTarget,
      weekStartsOn,
      now,
    }).focus;
  } else {
    const weeks = Math.max(1, (end - start) / (7 * 86400000));
    const gymPerWeek = (bySport.get("gym")?.length || 0) / weeks;
    if (sleep != null && sleep < 420)
      focus = `Sleep. About ${Math.ceil((420 - sleep) / 15) * 15} more minutes a night gets you to 7 hours.`;
    else if (gymPerWeek < gymTarget - 0.5)
      focus = `Get to the gym ${gymTarget} times a week. You averaged ${Math.round(gymPerWeek * 10) / 10}.`;
    else focus = "Keep the same rhythm. It is working.";
  }
  slides.push({
    id: "focus",
    kicker: "One thing to do next",
    value: "Your focus",
    text: focus,
  });

  return {
    title,
    slides,
    summary: slides
      .map((s) =>
        s.bars
          ? `${s.kicker}: ${s.bars.map((b) => `${b.label} ${formatDuration(b.minutes * 60)}`).join(", ")}.`
          : `${s.kicker}: ${s.id === "focus" ? "" : `${s.value}. `}${s.text}`,
      )
      .join("\n"),
  };
}
