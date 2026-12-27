/**
 * fitnessOS V3 — Deterministic Coaching Intelligence Engine
 *
 * Turns raw workouts, body scans, and Intervals.icu / watch wellness into
 * clear, empathetic, actionable daily guidance — zero paid LLM required.
 */

import {
  startOfLocalDay,
  startOfLocalWeek,
  isWithinRange,
  computeExerciseHistory,
  isTrainingActivity,
  formatDuration,
} from "./metrics.js";

/**
 * Derive current biological state & dynamic UI aura theme.
 * Modes: 'optimal' (emerald), 'peak' (amber), 'recover' (indigo/teal).
 */
export function computeReadinessTheme({
  latestTelemetry: telemetry,
  recentActivities = [],
  workoutSessions = [],
  weekSummary,
  signals = [],
  now: at = new Date(),
}) {
  const now = at.getTime();
  const offSignals = signals.filter((s) => s.status === "watch");
  const isStale =
    telemetry?.recorded_at &&
    now - new Date(telemetry.recorded_at).getTime() > 36 * 3600 * 1000;
  const latestTelemetry = isStale ? null : telemetry;
  const last24hCardio = recentActivities.filter(
    (a) => now - new Date(a.started_at).getTime() < 28 * 3600 * 1000,
  );
  const hadHardTrekOrMatch = last24hCardio.some(
    (a) =>
      (a.activity_type === "trekking" && (a.duration_sec || 0) >= 7200) ||
      (a.peak_hr || 0) >= 168 ||
      (a.effort || 0) >= 4,
  );

  const sleepScore =
    latestTelemetry?.sleep_score != null
      ? Number(latestTelemetry.sleep_score)
      : null;
  const rhr =
    latestTelemetry?.resting_hr != null
      ? Number(latestTelemetry.resting_hr)
      : null;
  const hrv = latestTelemetry?.hrv != null ? Number(latestTelemetry.hrv) : null;
  const sleepMin =
    latestTelemetry?.sleep_total_min != null
      ? Number(latestTelemetry.sleep_total_min)
      : null;

  const lowSleep =
    (sleepScore != null && sleepScore < 65) ||
    (sleepMin != null && sleepMin < 360);
  const highFatigue = hadHardTrekOrMatch || lowSleep || offSignals.length >= 2;

  const lastGym = [
    ...workoutSessions,
    ...recentActivities.filter((a) => a.activity_type === "gym"),
  ].sort((a, b) => new Date(b.started_at) - new Date(a.started_at))[0];
  const hoursSinceGym = lastGym
    ? Math.max(0, (now - new Date(lastGym.started_at).getTime()) / 3600000)
    : null;

  if (highFatigue || (hoursSinceGym != null && hoursSinceGym < 16)) {
    return {
      mode: "recover",
      label: "Recover & Rebuild",
      accentHex: "#38bdf8",
      glowRgba: "rgba(56, 189, 248, 0.16)",
      headline: hadHardTrekOrMatch
        ? "High court/trail strain logged recently"
        : lowSleep
          ? "Sleep recovery dipped below target"
          : offSignals.length >= 2
            ? "Your body is asking for an easier day"
            : "Muscles are actively rebuilding",
      prescription: hadHardTrekOrMatch
        ? "Keep today light: stretch, take an easy walk, or lift 5–10% less than usual."
        : lowSleep
          ? "Prioritize crisp technique over PR attempts today and aim for 7.5h+ sleep tonight."
          : offSignals.length >= 2
            ? "Walk, stretch or rest today, and save heavy lifting for tomorrow."
            : "Give heavy lifts a 24–48h window — light badminton, stretching, or rest works great.",
      metricsUsed: {
        sleepScore,
        rhr,
        hrv,
        hoursSinceGym: hoursSinceGym != null ? Math.round(hoursSinceGym) : null,
      },
    };
  }

  if (
    (sleepScore != null && sleepScore >= 80) ||
    (weekSummary?.counts?.gym || 0) === 0
  ) {
    return {
      mode: "peak",
      label: "Primed to Push",
      accentHex: "#ffb82e",
      glowRgba: "rgba(255, 184, 46, 0.16)",
      headline:
        sleepScore != null && sleepScore >= 80
          ? `Strong sleep score (${sleepScore}/100) — great window for overload`
          : "Fresh start — prime window for your anchor lift",
      prescription:
        "Attack your main compound lift first and take the +2.5 kg nudge where reps hit target.",
      metricsUsed: {
        sleepScore,
        rhr,
        hrv,
        hoursSinceGym: hoursSinceGym != null ? Math.round(hoursSinceGym) : null,
      },
    };
  }

  return {
    mode: "optimal",
    label: "Steady Momentum",
    accentHex: "#10f58c",
    glowRgba: "rgba(16, 245, 140, 0.14)",
    headline: "Balanced capacity for hybrid training",
    prescription:
      "Hit your planned split or court session and keep protein high to fuel recomposition.",
    metricsUsed: {
      sleepScore,
      rhr,
      hrv,
      hoursSinceGym: hoursSinceGym != null ? Math.round(hoursSinceGym) : null,
    },
  };
}

export const average = (nums) => nums.reduce((s, n) => s + n, 0) / nums.length;

export function dailySeries(telemetry, field) {
  const byDay = new Map();
  for (const row of telemetry) {
    if (row[field] == null) continue;
    const date = row.wellness_date || todayIsoKey(new Date(row.recorded_at));
    if (!byDay.has(date)) byDay.set(date, { date, value: Number(row[field]) });
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Long-term fitness against recent fatigue, from Intervals.icu's daily load averages.
 */
export function computeFitness(telemetry = [], now = new Date()) {
  const fitness = dailySeries(telemetry, "ctl");
  const fatigue = dailySeries(telemetry, "atl").at(-1);
  const latest = fitness.at(-1);
  const oldestFresh = new Date(now);
  oldestFresh.setDate(oldestFresh.getDate() - 2);
  if (!latest || !fatigue || latest.date < todayIsoKey(oldestFresh))
    return null;

  // A day without watch data is a rest day, on which Intervals.icu lets both fade
  const idleDays = Math.max(
    0,
    (Date.parse(todayIsoKey(now)) - Date.parse(latest.date)) / 86400000,
  );
  const fitnessNow = latest.value * Math.exp(-idleDays / 42);
  const fatigueNow = fatigue.value * Math.exp(-idleDays / 7);
  if (fitnessNow < 5) return null;

  const monthAgo = new Date(now);
  monthAgo.setDate(monthAgo.getDate() - 28);
  const before = fitness.findLast((p) => p.date <= todayIsoKey(monthAgo));
  const freshness = fitnessNow - fatigueNow;

  // Same limits as the form zones in Intervals.icu
  let status = "good";
  let label = "Balanced";
  let text = "Your recent training matches what your body is used to.";
  if (freshness < -30) {
    status = "watch";
    label = "Overloaded";
    text =
      "You are doing far more than your body is used to. Plan an easy day or two.";
  } else if (freshness < -10) {
    label = "Building";
    text =
      "You are training more than usual, which is how fitness grows. Keep sleep up.";
  } else if (freshness > 20) {
    status = "ok";
    label = "Losing fitness";
    text = "You have done less than usual lately. Time to get moving again.";
  } else if (freshness > 5) {
    label = "Fresh";
    text = "You are well rested. A good time for a hard session.";
  }

  const fatigueByDay = new Map(
    dailySeries(telemetry, "atl").map((p) => [p.date, p.value]),
  );
  return {
    fitness: Math.round(fitnessNow),
    fatigue: Math.round(fatigueNow),
    change: before ? Math.round(fitnessNow - before.value) : null,
    points: fitness.map((p) => ({
      label: new Date(`${p.date}T12:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      fitness: p.value,
      fatigue: fatigueByDay.get(p.date) ?? null,
    })),
    status,
    label,
    text,
  };
}

/** This week so far against the same days last week; on the first day it reviews last week. */
export function buildWeeklyReview({
  workoutSessions = [],
  activities = [],
  telemetry = [],
  gymTarget = 3,
  weekStartsOn = "monday",
  now = new Date(),
}) {
  const shiftDays = (date, days) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  };
  const thisWeek = startOfLocalWeek(now, weekStartsOn);
  const isFirstDay = startOfLocalDay(now).getTime() === thisWeek.getTime();
  const start = isFirstDay ? shiftDays(thisWeek, -7) : thisWeek;
  const end = isFirstDay ? thisWeek : new Date(now);

  const training = [
    ...workoutSessions.map((w) => ({ ...w, activity_type: "gym" })),
    ...activities.filter(isTrainingActivity),
  ];
  const sleepDays = dailySeries(telemetry, "sleep_total_min");
  const totals = (from, to) => {
    const done = training.filter((t) => isWithinRange(t.started_at, from, to));
    const lastDay = todayIsoKey(new Date(to.getTime() - 1));
    const nights = sleepDays.filter(
      (p) => p.date >= todayIsoKey(from) && p.date <= lastDay,
    );
    return {
      count: done.length,
      gym: done.filter((t) => t.activity_type === "gym").length,
      minutes: done.reduce((s, t) => s + (Number(t.duration_sec) || 0) / 60, 0),
      sleep: nights.length >= 2 ? average(nights.map((p) => p.value)) : null,
    };
  };
  const current = totals(start, end);
  const previous = totals(shiftDays(start, -7), shiftDays(end, -7));
  if (current.count === 0 && previous.count === 0) return null;

  const moreMinutes = current.minutes - previous.minutes;
  let win = null;
  if (current.gym >= gymTarget)
    win = `You hit your gym target with ${current.gym} sessions.`;
  else if (moreMinutes >= 15)
    win = `You trained ${formatDuration(moreMinutes * 60)} more than the week before.`;
  else if (current.count > 0)
    win = `You showed up ${current.count} ${current.count === 1 ? "time" : "times"}.`;

  const gymLeft = gymTarget - current.gym;
  let focus = "Keep the same rhythm. It is working.";
  if (
    previous.minutes > 0 &&
    current.minutes > previous.minutes * 1.5 &&
    moreMinutes > 60
  )
    focus = "Training jumped a lot, so keep the next days lighter.";
  else if (current.sleep != null && current.sleep < 420)
    focus = `Sleep. Go to bed about ${Math.ceil((420 - current.sleep) / 15) * 15} min earlier to reach 7 hours.`;
  else if (gymLeft > 0)
    focus = isFirstDay
      ? `Get ${gymTarget} gym sessions in this week. Last week you did ${current.gym}.`
      : `${gymLeft} more gym ${gymLeft === 1 ? "session" : "sessions"} to reach your target.`;

  return {
    title: isFirstDay ? "Last week" : "Your week so far",
    stats: [
      {
        label: "Workouts",
        value: String(current.count),
        change: current.count - previous.count,
        changeText: String(Math.abs(current.count - previous.count)),
      },
      {
        label: "Active time",
        value: formatDuration(current.minutes * 60),
        change: Math.round(moreMinutes),
        changeText: formatDuration(Math.abs(moreMinutes) * 60),
      },
      current.sleep != null && {
        label: "Sleep a night",
        value: formatDuration(current.sleep * 60),
        change:
          previous.sleep == null
            ? 0
            : Math.round(current.sleep - previous.sleep),
        changeText: formatDuration(
          Math.abs(current.sleep - (previous.sleep ?? current.sleep)) * 60,
        ),
      },
    ].filter(Boolean),
    win,
    focus,
  };
}

/**
 * Compare recovery and training with the user's own recent normal, in plain words.
 * Status: good | ok | watch | learning (not enough history yet).
 */
export function computeSignals({
  telemetry = [],
  workoutSessions = [],
  activities = [],
  now = new Date(),
}) {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const oldestFresh = todayIsoKey(yesterday);
  const signals = [];

  const addDaily = (key, label, field, format, judge) => {
    const points = dailySeries(telemetry, field);
    const latest = points.at(-1);
    if (!latest || latest.date < oldestFresh) return;
    const history = points.slice(-29, -1).map((p) => p.value);
    const normal = history.length >= 5 ? average(history) : null;
    signals.push({
      key,
      label,
      value: format(latest.value),
      normal: normal == null ? null : format(normal),
      amount: latest.value,
      usual: normal,
      isToday: latest.date === todayIsoKey(now),
      points,
      ...judge(latest.value, normal),
    });
  };

  const learning = (label) => ({
    status: "learning",
    text: `Still learning your normal ${label}`,
  });

  addDaily(
    "sleep",
    "Sleep",
    "sleep_total_min",
    (v) => formatDuration(v * 60),
    (v, normal) => {
      if (v < 360 || (normal != null && v < normal - 60))
        return { status: "watch", text: "You slept less than you need" };
      if (v >= 420) return { status: "good", text: "You slept enough" };
      return { status: "ok", text: "Sleep was a little short of 7 hours" };
    },
  );
  addDaily(
    "rhr",
    "Resting heart rate",
    "resting_hr",
    (v) => `${Math.round(v)} bpm`,
    (v, normal) => {
      if (normal == null) return learning("resting heart rate");
      const diff = Math.round(v - normal);
      if (diff >= 4)
        return {
          status: "watch",
          text: `Resting heart rate is ${diff} above your normal, often a sign of tiredness, stress or illness`,
        };
      if (diff <= 0)
        return { status: "good", text: "Resting heart rate is calm" };
      return { status: "ok", text: "Resting heart rate is close to normal" };
    },
  );
  addDaily(
    "hrv",
    "Heart rate variability",
    "hrv",
    (v) => `${Math.round(v)} ms`,
    (v, normal) => {
      if (normal == null) return learning("heart rate variability");
      if (v < normal * 0.9)
        return {
          status: "watch",
          text: "Heart rate variability is well below your normal, so recovery is behind",
        };
      if (v >= normal)
        return {
          status: "good",
          text: "Heart rate variability looks recovered",
        };
      return {
        status: "ok",
        text: "Heart rate variability is close to normal",
      };
    },
  );

  const training = [
    ...workoutSessions,
    ...activities.filter(isTrainingActivity),
  ];
  if (training.length > 0) {
    const minutesBetween = (fromDay, toDay) =>
      training.reduce((sum, t) => {
        const age = (now - new Date(t.started_at)) / 86400000;
        return age >= fromDay && age < toDay
          ? sum + (Number(t.duration_sec) || 0) / 60
          : sum;
      }, 0);
    const oldestAge = Math.max(
      ...training.map((t) => (now - new Date(t.started_at)) / 86400000),
    );
    const recent = minutesBetween(0, 7);
    const priorWeeks = Math.min(3, Math.floor((oldestAge - 7) / 7));
    const usual =
      priorWeeks >= 2
        ? minutesBetween(7, 7 + priorWeeks * 7) / priorWeeks
        : null;
    signals.push({
      key: "training",
      label: "Training, last 7 days",
      value: formatDuration(recent * 60),
      normal: usual ? formatDuration(usual * 60) : null,
      amount: recent,
      usual,
      isToday: true,
      points: [],
      ...(!usual
        ? learning("training week")
        : recent > usual * 1.5 && recent - usual > 60
          ? {
              status: "watch",
              text: "You trained much more than usual this week",
            }
          : recent < usual * 0.5
            ? { status: "ok", text: "A lighter week than usual" }
            : { status: "good", text: "Training is at a steady level" }),
    });
  }

  return signals;
}

/** One clear suggestion for today, with the reasons behind it. */
export function computeTodayPlan({
  readiness,
  signals = [],
  goals = [],
  weekSummary,
  monthSummary,
  nextRoutine,
  trainedToday = false,
  now = new Date(),
}) {
  const left = (type) => {
    const goal = goals.find(
      (g) =>
        g.activity_type === type &&
        g.metric === "sessions" &&
        g.status === "active",
    );
    if (!goal) return 0;
    const summary = goal.period === "monthly" ? monthSummary : weekSummary;
    return Math.max(
      0,
      Number(goal.target_value) - (summary?.counts?.[type] || 0),
    );
  };
  const gymLeft = left("gym");
  const courtLeft = left("badminton");
  const trekLeft = left("trekking");
  const hasGymGoal = goals.some(
    (g) => g.activity_type === "gym" && g.status === "active",
  );
  const reasons = ["watch", "good", "ok"]
    .flatMap((status) => signals.filter((s) => s.status === status))
    .slice(0, 3);
  const daysLeft =
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() -
    now.getDate();

  if (trainedToday)
    return {
      kind: "done",
      title: "You trained today. Now recover",
      detail: "Eat your protein, drink water and aim for 7+ hours of sleep.",
      reasons,
    };
  if (readiness.mode === "recover")
    return {
      kind: "rest",
      title: "Take it easy today",
      detail:
        hasGymGoal && gymLeft === 0
          ? `${readiness.prescription} Your gym target for this week is already done.`
          : readiness.prescription,
      reasons,
    };
  if (gymLeft > 0)
    return {
      kind: "workout",
      title: nextRoutine
        ? `Do ${nextRoutine.title} today`
        : "Go to the gym today",
      detail: `${gymLeft} ${gymLeft === 1 ? "workout" : "workouts"} left to reach this week's target.`,
      reasons,
    };
  if (courtLeft > 0)
    return {
      kind: "badminton",
      title: "Play badminton today",
      detail: "Your gym target is done. A match completes your week.",
      reasons,
    };
  const trekNote =
    trekLeft > 0
      ? ` ${daysLeft === 0 ? "Today is the last day" : `${daysLeft} ${daysLeft === 1 ? "day is" : "days are"} left`} for this month's trek.`
      : "";
  if (signals.some((s) => s.status === "watch"))
    return {
      kind: "rest",
      title: "Rest today. Your week is done",
      detail: `You hit this week's targets, so let your body catch up.${trekNote}`,
      reasons,
    };
  if (trekLeft > 0)
    return {
      kind: "trekking",
      title: "A good time for a trek",
      detail: `This week's targets are done.${trekNote}`,
      reasons,
    };
  return {
    kind: "free",
    title: "Targets done. Enjoy your day",
    detail: "Rest, or do something active that you enjoy.",
    reasons,
  };
}

/**
 * Compute 12-week Consistency Score (% of weeks hitting at least target sessions)
 * — replaces fragile, guilt-inducing daily streaks!
 */
export function computeConsistencyScore({
  workoutSessions = [],
  activities: allActivities = [],
  weeklyTarget = 3,
  weeks = 12,
  weekStartsOn = "monday",
  now = new Date(),
}) {
  const activities = allActivities.filter(isTrainingActivity);
  const thisWeekStart = startOfLocalWeek(now, weekStartsOn);
  const history = [];
  let activeWeeks = 0;
  let hitWeeks = 0;

  // Find earliest record so brand-new users aren't penalized for weeks before they joined!
  const allDates = [
    ...workoutSessions.map((w) => new Date(w.started_at).getTime()),
    ...activities.map((a) => new Date(a.started_at).getTime()),
  ].filter((t) => Number.isFinite(t));

  if (allDates.length === 0) {
    return { scorePct: null, hitWeeks: 0, trackedWeeks: 0, history: [] };
  }

  const earliest = Math.min(...allDates);

  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = new Date(thisWeekStart);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const count =
      workoutSessions.filter((w) => isWithinRange(w.started_at, start, end))
        .length +
      activities.filter((a) => isWithinRange(a.started_at, start, end)).length;

    const countsTowardScore = end.getTime() > earliest;
    if (countsTowardScore) {
      activeWeeks += 1;
      if (count >= weeklyTarget) hitWeeks += 1;
    }

    history.push({
      label: start.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      count,
      target: weeklyTarget,
      hit: count >= weeklyTarget,
      tracked: countsTowardScore,
    });
  }

  const scorePct =
    activeWeeks > 0 ? Math.round((hitWeeks / activeWeeks) * 100) : 0;
  return { scorePct, hitWeeks, trackedWeeks: activeWeeks, history };
}

/**
 * Busy-week plan shrinker: if it's Thu+ and user still has 2+ gym sessions left,
 * gently suggest compressing to 1x Full Body Express without guilt.
 */
export function evaluateBusyWeekPlan({
  weekSummary,
  gymGoalTarget = 3,
  routines = [],
  now = new Date(),
}) {
  const day = now.getDay(); // 0 Sun, 1 Mon ... 6 Sat
  const isLateWeek = day === 0 || day >= 4; // Thu–Sun
  const doneGym = weekSummary?.counts?.gym || 0;
  const remaining = Math.max(0, gymGoalTarget - doneGym);

  if (!isLateWeek || remaining < 2) return null;
  const express =
    routines.find((r) => r.slug === "full_body") || routines[0] || null;
  if (!express) return null;

  return {
    remaining,
    doneGym,
    suggestedRoutine: express,
    message: `Busy week? You have ${remaining} lifts left — knock out one ${express.title} session to protect momentum instead of stressing over catching up.`,
  };
}

/**
 * Smart Deload Guard: checks if any primary lift shows consecutive est. 1RM dips
 * across 3+ sessions.
 */
export function detectDeloadSignal(
  workoutSets = [],
  candidateSlugs = [
    "bench_press",
    "barbell_squat",
    "overhead_press",
    "deadlift",
  ],
) {
  for (const slug of candidateSlugs) {
    const hist = computeExerciseHistory(workoutSets, slug);
    if (hist.length >= 3) {
      const last3 = hist.slice(-3);
      if (
        last3[2].est1RM < last3[1].est1RM &&
        last3[1].est1RM < last3[0].est1RM
      ) {
        const dropPct = Math.round(
          ((last3[0].est1RM - last3[2].est1RM) / last3[0].est1RM) * 100,
        );
        if (dropPct >= 3) {
          return {
            needed: true,
            slug,
            dropPct,
            message: `${slug.replace(/_/g, " ")} dipped ${dropPct}% across 3 straight sessions — consider a 1-week deload (drop volume ~30%, keep crisp form).`,
          };
        }
      }
    }
  }
  return { needed: false };
}

/**
 * Recomp Scorecard + 90-day Pace Projection + Simple Nutrition Guardrails.
 */
export function computeRecompCoach({
  scans = [],
  exerciseRecords = [],
  targetBfPct = 17.5,
}) {
  if (!scans || scans.length === 0) {
    return {
      status: "no_data",
      headline: "Add your first body scan",
      summary:
        "Log a weigh-in or full scan to unlock recomp coaching & protein targets.",
    };
  }

  const sorted = [...scans].sort(
    (a, b) => new Date(a.measured_at) - new Date(b.measured_at),
  );
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  // Weigh-ins carry only weight, so compare scans that actually measured each metric
  const bfScans = sorted.filter((s) => s.body_fat_pct != null);
  const smmScans = sorted.filter((s) => s.skeletal_muscle_kg != null);
  const firstBf = bfScans[0];
  const latestBf = bfScans[bfScans.length - 1];
  const weightKg = Number(latest.weight_kg) || 80;
  const bmr =
    Number(sorted.findLast((s) => s.bmr_kcal != null)?.bmr_kcal) ||
    Math.round(weightKg * 21.5);

  const nutrition = {
    proteinMinG: Math.round(weightKg * 1.6),
    proteinMaxG: Math.round(weightKg * 2.0),
    recompKcalLow: Math.round(bmr * 1.25),
    recompKcalHigh: Math.round(bmr * 1.42),
    bmr,
  };

  let status = "baseline";
  let headline = "This is your starting point. Scan again in 30 days";
  let summary = `Aim for ${nutrition.proteinMinG}–${nutrition.proteinMaxG}g protein daily while lifting 3–4×/week to keep muscle and steadily trim fat.`;
  let projectedDate = null;

  if (sorted.length >= 2) {
    const wDelta =
      Math.round((Number(latest.weight_kg) - Number(first.weight_kg)) * 10) /
      10;
    const bfDelta =
      bfScans.length >= 2
        ? Math.round(
            (Number(latestBf.body_fat_pct) - Number(firstBf.body_fat_pct)) * 10,
          ) / 10
        : null;
    const smmDelta =
      smmScans.length >= 2
        ? Math.round(
            (Number(smmScans[smmScans.length - 1].skeletal_muscle_kg) -
              Number(smmScans[0].skeletal_muscle_kg)) *
              10,
          ) / 10
        : null;

    if (
      bfDelta != null &&
      bfDelta < 0 &&
      (smmDelta == null || smmDelta >= -0.2)
    ) {
      status = "recomping";
      headline = "Recomposition is working";
      summary = `Body fat shifted ${bfDelta}% while muscle held ${smmDelta != null ? `${smmDelta >= 0 ? "+" : ""}${smmDelta} kg` : "steady"} (${wDelta >= 0 ? "+" : ""}${wDelta} kg scale).`;
      const daysBetween =
        (new Date(latestBf.measured_at) - new Date(firstBf.measured_at)) /
        86400000;
      const bfRemaining = Number(latestBf.body_fat_pct) - targetBfPct;
      if (bfRemaining > 0 && daysBetween >= 7) {
        const ratePerDay = Math.abs(bfDelta) / daysBetween;
        const estDays = Math.min(540, Math.round(bfRemaining / ratePerDay));
        const d = new Date(latestBf.measured_at);
        d.setDate(d.getDate() + estDays);
        projectedDate = d.toLocaleDateString(undefined, {
          month: "short",
          year: "numeric",
        });
      }
    } else if (Math.abs(wDelta) <= 0.6 && exerciseRecords.length > 0) {
      status = "flat_scale_win";
      headline = "Scale steady — watch strength & waist";
      summary =
        "Flat scale weight is normal during recomp. Keep progressing your lifts and compare body fat % on your next scan.";
    } else {
      status = "tracking";
      headline = `${wDelta > 0 ? "+" : ""}${wDelta} kg since baseline`;
      summary = `Track 1 more scan alongside your weekly lifts to verify whether changes are muscle or fat.`;
    }
  }

  return {
    status,
    headline,
    summary,
    nutrition,
    projectedDate,
    latest,
    first,
    scanCount: sorted.length,
  };
}

/**
 * Monthly "Wrapped" review summary card.
 */
export function buildMonthlyWrapped({
  workoutSessions = [],
  activities = [],
  exerciseRecords = [],
  targetMonth = new Date(),
}) {
  const start = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
  const end = new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth() + 1,
    1,
  );

  const monthGym = workoutSessions.filter((w) =>
    isWithinRange(w.started_at, start, end),
  );
  const monthActs = activities.filter((a) =>
    isWithinRange(a.started_at, start, end),
  );
  const badminton = monthActs.filter(
    (a) => a.activity_type === "badminton",
  ).length;
  const treks = monthActs.filter((a) => a.activity_type === "trekking");
  const totalElevM = treks.reduce(
    (s, t) => s + (Number(t.elevation_gain_m) || 0),
    0,
  );
  const totalDistKm =
    Math.round(
      monthActs.reduce((s, a) => s + (Number(a.distance_km) || 0), 0) * 10,
    ) / 10;
  const totalVolumeKg = Math.round(
    monthGym.reduce((s, w) => s + (Number(w.total_volume_kg) || 0), 0),
  );
  const totalMinutes = Math.round(
    (monthGym.reduce((s, w) => s + (Number(w.duration_sec) || 0), 0) +
      monthActs.reduce((s, a) => s + (Number(a.duration_sec) || 0), 0)) /
      60,
  );
  const topLift = exerciseRecords[0] || null;

  return {
    monthLabel: start.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    }),
    gymCount:
      monthGym.length +
      monthActs.filter((a) => a.activity_type === "gym").length,
    badmintonCount: badminton,
    trekCount: treks.length,
    totalSessions: monthGym.length + monthActs.length,
    totalMinutes,
    totalVolumeKg,
    totalElevM,
    totalDistKm,
    topLift,
  };
}

/** Protein and water follow body weight; without one the advice stays general. */
export function dailyHabits(weightKg) {
  const kg = Number(weightKg) || 0;
  const protein = Math.round((kg * 1.7) / 5) * 5;
  const water = Math.round(kg * 0.035 * 2) / 2;
  return [
    {
      key: "protein",
      label: kg ? `Protein ${protein}g+` : "Protein at each meal",
    },
    { key: "water", label: `Water ${kg ? water : 2}L+` },
    { key: "sleep", label: "Sleep 7h+" },
  ];
}

export function todayIsoKey(d = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
