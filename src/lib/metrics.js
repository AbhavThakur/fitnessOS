/**
 * Pure domain math for fitnessOS V2.
 * All date windows respect local timezone (no UTC off-by-one bugs for IST etc.)
 * and never fabricate placeholder values when data is empty.
 */

const DAY_MS = 86400000;

export function startOfLocalDay(input = new Date()) {
  const d = new Date(input);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Start of calendar week in local time. Defaults to Monday (ISO week).
 */
export function startOfLocalWeek(input = new Date(), weekStartsOn = "monday") {
  const d = startOfLocalDay(input);
  const day = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diff = weekStartsOn === "sunday" ? day : day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  return d;
}

export function startOfLocalMonth(input = new Date()) {
  const d = startOfLocalDay(input);
  d.setDate(1);
  return d;
}

export function isWithinRange(dateInput, start, end) {
  const t = new Date(dateInput).getTime();
  return Number.isFinite(t) && t >= start.getTime() && t < end.getTime();
}

export function getCurrentWeekRange(now = new Date(), weekStartsOn = "monday") {
  const start = startOfLocalWeek(now, weekStartsOn);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

export function getCurrentMonthRange(now = new Date()) {
  const start = startOfLocalMonth(now);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { start, end };
}

/** Recorded by a watch and synced, not typed in by hand. */
export const isFromWatch = (a) => a.source === "zepp" || a.source === "fitbit";

/** The watch auto-records walks and 3-minute bike hops, which are not workouts. */
export function isTrainingActivity(a) {
  if (a.activity_type === "walking") return false;
  return !isFromWatch(a) || (Number(a.duration_sec) || 0) >= 1200;
}

/** A gym session worn on the watch and also logged in the app is one workout. */
export function dropLoggedWatchGym(activities = [], workoutSessions = []) {
  const loggedDays = new Set(
    workoutSessions.map((w) => new Date(w.started_at).toDateString()),
  );
  return activities.filter(
    (a) =>
      !isFromWatch(a) ||
      a.activity_type !== "gym" ||
      !loggedDays.has(new Date(a.started_at).toDateString()),
  );
}

/** Intervals.icu id of a synced activity, or null for anything logged by hand. */
export function getIntervalsId(activity) {
  const id = String(activity?.external_id || "");
  return id.startsWith("icu_") ? id.slice(4) : null;
}

/** The watch recording of a gym workout that was also logged in the app. */
export function findWatchGym(session, activities = []) {
  const day = new Date(session.started_at).toDateString();
  return (
    activities
      .filter(
        (a) =>
          isFromWatch(a) &&
          a.activity_type === "gym" &&
          new Date(a.started_at).toDateString() === day,
      )
      .sort((a, b) => b.duration_sec - a.duration_sec)[0] || null
  );
}

/** Compare an activity with the user's previous ones of the same sport, in plain words. */
export function compareToUsual(activity, activities = []) {
  const start = new Date(activity.started_at).getTime();
  const previous = activities
    .filter((a) => {
      const t = new Date(a.started_at).getTime();
      return (
        a.activity_type === activity.activity_type &&
        a.id !== activity.id &&
        t < start &&
        t > start - 120 * DAY_MS &&
        (a.activity_type === "walking" || isTrainingActivity(a))
      );
    })
    .sort((a, b) => new Date(b.started_at) - new Date(a.started_at))
    .slice(0, 10);
  if (previous.length < 3) return null;

  const mean = (nums) => nums.reduce((s, n) => s + n, 0) / nums.length;
  const minutes = Math.round(
    (activity.duration_sec - mean(previous.map((a) => a.duration_sec))) / 60,
  );
  const parts = [
    Math.abs(minutes) < 5
      ? "about your usual length"
      : `${Math.abs(minutes)} min ${minutes > 0 ? "longer" : "shorter"} than usual`,
  ];

  const heartRates = previous.map((a) => Number(a.avg_hr)).filter(Boolean);
  if (activity.avg_hr && heartRates.length >= 3) {
    const bpm = Math.round(activity.avg_hr - mean(heartRates));
    parts.push(
      Math.abs(bpm) < 4
        ? "at your usual heart rate"
        : `with heart rate ${Math.abs(bpm)} bpm ${bpm > 0 ? "higher" : "lower"}`,
    );
  }
  const text = parts.join(", ");
  return {
    count: previous.length,
    text: `${text[0].toUpperCase()}${text.slice(1)}.`,
  };
}

/** Group the watch's heart rate zones into easy, moderate and hard. */
export function summarizeEffort(zones = []) {
  const total = zones.reduce((s, z) => s + z.sec, 0);
  if (total <= 0) return null;

  const hardFrom = Math.ceil(zones.length / 2) + 1;
  const group = ([label, members]) => {
    const sec = members.reduce((s, z) => s + z.sec, 0);
    const low = members[0].low;
    const high = members.at(-1).high;
    return {
      label,
      sec,
      pct: Math.round((sec / total) * 100),
      range:
        low == null
          ? `up to ${high} bpm`
          : label === "Hard"
            ? `${low} bpm and above`
            : `${low}–${high} bpm`,
    };
  };
  const levels = [
    ["Easy", zones.filter((z) => z.zone <= 2 && z.zone < hardFrom)],
    ["Moderate", zones.filter((z) => z.zone > 2 && z.zone < hardFrom)],
    ["Hard", zones.filter((z) => z.zone >= hardFrom)],
  ]
    .filter(([, members]) => members.length > 0)
    .map(group);

  const pctOf = (label) => levels.find((l) => l.label === label)?.pct || 0;
  const text =
    pctOf("Hard") >= 40
      ? "A hard session. Give yourself an easier day if you still feel it tomorrow."
      : pctOf("Easy") >= 60
        ? "Mostly easy effort. Good for stamina without much fatigue."
        : "A solid mix of easy and harder effort.";
  return { levels, text };
}

const isTrainingEntry = (e) => e.kind === "gym" || isTrainingActivity(e.raw);

/** Newest-first log entries per week, with walks and tiny rides kept apart in `minor`. */
export function groupEntriesByWeek(
  entries,
  { weekStartsOn = "monday", foldMinor = true, now = new Date() } = {},
) {
  const thisWeek = startOfLocalWeek(now, weekStartsOn);
  const lastWeek = new Date(thisWeek);
  lastWeek.setDate(lastWeek.getDate() - 7);
  const short = (d) =>
    d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  const groups = new Map();
  for (const e of entries) {
    const start = startOfLocalWeek(e.started_at, weekStartsOn);
    const key = start.toDateString();
    if (!groups.has(key)) {
      const last = new Date(start);
      last.setDate(last.getDate() + 6);
      const label =
        key === thisWeek.toDateString()
          ? "This week"
          : key === lastWeek.toDateString()
            ? "Last week"
            : `${short(start)} – ${short(last)}`;
      groups.set(key, { key, label, main: [], minor: [], minutes: 0 });
    }
    const group = groups.get(key);
    if (foldMinor && !isTrainingEntry(e)) {
      group.minor.push(e);
    } else {
      group.main.push(e);
      group.minutes += (Number(e.duration_sec) || 0) / 60;
    }
  }
  return [...groups.values()];
}

/** Full weeks covering one month, with the workouts and sports of each day. */
export function buildMonthCalendar(
  entries,
  month,
  { weekStartsOn = "monday", now = new Date() } = {},
) {
  const byDay = new Map();
  for (const e of entries.filter(isTrainingEntry)) {
    const key = new Date(e.started_at).toDateString();
    const day = byDay.get(key) || { minutes: 0, types: [] };
    day.minutes += (Number(e.duration_sec) || 0) / 60;
    if (!day.types.includes(e.type)) day.types.push(e.type);
    byDay.set(key, day);
  }

  const { start, end } = getCurrentMonthRange(month);
  const days = [];
  const cursor = startOfLocalWeek(start, weekStartsOn);
  while (cursor < end || days.length % 7 !== 0) {
    const key = cursor.toDateString();
    days.push({
      key,
      dayNum: cursor.getDate(),
      inMonth: cursor >= start && cursor < end,
      isToday: key === new Date(now).toDateString(),
      minutes: Math.round(byDay.get(key)?.minutes || 0),
      types: byDay.get(key)?.types || [],
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

/** Training minutes per sport for the last few weeks, oldest first. */
export function weeklyMinutesBySport(
  entries,
  { weeks = 8, weekStartsOn = "monday", now = new Date() } = {},
) {
  const totals = {};
  const rows = Array.from({ length: weeks }, (_, i) => {
    const start = startOfLocalWeek(now, weekStartsOn);
    start.setDate(start.getDate() - (weeks - 1 - i) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const row = {
      label: start.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    };
    for (const e of entries) {
      if (!isTrainingEntry(e) || !isWithinRange(e.started_at, start, end))
        continue;
      const minutes = Math.round((Number(e.duration_sec) || 0) / 60);
      row[e.type] = (row[e.type] || 0) + minutes;
      totals[e.type] = (totals[e.type] || 0) + minutes;
    }
    return row;
  });
  const types = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);
  return { rows, types };
}

/**
 * Epley estimated 1RM formula. Returns 0 for invalid inputs.
 */
export function estimate1RM(weightKg, reps) {
  const w = Number(weightKg) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

/**
 * Compute working volume (excludes warmup sets) for a set array.
 */
export function computeSessionTotals(sets = []) {
  let totalSets = 0;
  let workingSets = 0;
  let totalVolumeKg = 0;

  for (const s of sets) {
    const w = Number(s.weight_kg ?? s.weight ?? 0);
    const r = Number(s.reps ?? 0);
    const isWarmup = Boolean(s.is_warmup ?? s.isWarmup);
    if (s.completed === false) continue;
    totalSets += 1;
    if (!isWarmup) {
      workingSets += 1;
      if (w > 0 && r > 0 && s.duration_sec == null) totalVolumeKg += w * r;
    }
  }

  return {
    totalSets,
    workingSets,
    totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
  };
}

/**
 * Suggest next target weight/reps based on the most recent session's working sets.
 * Simple double-progression logic: if all working sets hit >= targetReps, suggest +2.5 kg.
 */
export function suggestNextTarget(
  lastSets = [],
  targetReps = 10,
  incrementKg = 2.5,
) {
  const working = (lastSets || []).filter(
    (s) =>
      !s.is_warmup && Number(s.weight_kg ?? 0) > 0 && Number(s.reps ?? 0) > 0,
  );
  if (working.length === 0) return null;

  const topWeight = Math.max(...working.map((s) => Number(s.weight_kg)));
  const setsAtTop = working.filter((s) => Number(s.weight_kg) === topWeight);
  const allHitTarget = setsAtTop.every((s) => Number(s.reps) >= targetReps);
  const bestReps = Math.max(...setsAtTop.map((s) => Number(s.reps)));

  if (allHitTarget) {
    return {
      weight_kg: Math.round((topWeight + incrementKg) * 2) / 2,
      reps: targetReps,
      reason: `Hit ${setsAtTop.length}×${targetReps}+ last time — try +${incrementKg} kg`,
      action: "increase_weight",
    };
  }

  return {
    weight_kg: topWeight,
    reps: Math.min(targetReps, bestReps + 1),
    reason: `Last best: ${topWeight} kg × ${bestReps} — aim for ${Math.min(targetReps, bestReps + 1)} reps`,
    action: "increase_reps",
  };
}

/**
 * Build per-exercise best 1RM records and full time-series progression from workout_sets.
 */
export function computeExerciseRecords(sets = []) {
  const bySlug = {};

  for (const s of sets) {
    // Timed sets store seconds in reps, which would produce a bogus 1RM
    if (s.is_warmup || s.duration_sec != null) continue;
    const w = Number(s.weight_kg) || 0;
    const r = Number(s.reps) || 0;
    if (w <= 0 || r <= 0) continue;
    const e1rm = estimate1RM(w, r);
    const slug = s.exercise_slug;
    if (!slug) continue;

    const cur = bySlug[slug];
    if (!cur || e1rm > cur.est1RM) {
      bySlug[slug] = {
        slug,
        name: s.exercise_name || slug,
        category: s.category || "General",
        weight_kg: w,
        reps: r,
        est1RM: e1rm,
        date: s.completed_at,
      };
    }
  }

  return Object.values(bySlug).sort((a, b) => b.est1RM - a.est1RM);
}

/**
 * Group workout sets by session date for a single exercise progression chart.
 */
export function computeExerciseHistory(sets = [], exerciseSlug) {
  const sessions = new Map();

  for (const s of sets) {
    if (
      s.exercise_slug !== exerciseSlug ||
      s.is_warmup ||
      s.duration_sec != null
    )
      continue;
    const w = Number(s.weight_kg) || 0;
    const r = Number(s.reps) || 0;
    if (w <= 0 && r <= 0) continue;
    const d = new Date(s.completed_at);
    const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const e1rm = estimate1RM(w, r);
    const vol = w * r;

    if (!sessions.has(dayKey)) {
      sessions.set(dayKey, {
        date: dayKey,
        bestWeight: w,
        bestReps: r,
        est1RM: e1rm,
        volumeKg: vol,
        sets: [{ weight_kg: w, reps: r }],
      });
    } else {
      const entry = sessions.get(dayKey);
      entry.volumeKg += vol;
      entry.sets.push({ weight_kg: w, reps: r });
      if (e1rm > entry.est1RM) {
        entry.est1RM = e1rm;
        entry.bestWeight = w;
        entry.bestReps = r;
      }
    }
  }

  return Array.from(sessions.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

/**
 * Count how many times each activity type occurred inside a date window.
 * Includes gym workout_sessions under key 'gym'.
 */
export function summarizeWindow({
  workoutSessions = [],
  activities = [],
  start,
  end,
}) {
  const counts = { gym: 0 };
  const distanceByType = {};
  const elevationByType = {};
  const minutesByType = {};
  let totalMinutes = 0;
  let totalSessions = 0;
  let gymVolumeKg = 0;

  for (const w of workoutSessions) {
    if (!isWithinRange(w.started_at, start, end)) continue;
    counts.gym += 1;
    totalSessions += 1;
    gymVolumeKg += Number(w.total_volume_kg) || 0;
    const mins = (Number(w.duration_sec) || 0) / 60;
    minutesByType.gym = (minutesByType.gym || 0) + mins;
    totalMinutes += mins;
  }

  for (const a of activities) {
    if (!isWithinRange(a.started_at, start, end)) continue;
    const key = String(a.activity_type || "other").toLowerCase();
    counts[key] = (counts[key] || 0) + 1;
    if (isTrainingActivity(a)) totalSessions += 1;
    distanceByType[key] =
      (distanceByType[key] || 0) + (Number(a.distance_km) || 0);
    elevationByType[key] =
      (elevationByType[key] || 0) + (Number(a.elevation_gain_m) || 0);
    const mins = (Number(a.duration_sec) || 0) / 60;
    minutesByType[key] = (minutesByType[key] || 0) + mins;
    totalMinutes += mins;
  }

  return {
    counts,
    distanceByType,
    elevationByType,
    minutesByType,
    totalSessions,
    totalMinutes: Math.round(totalMinutes),
    gymVolumeKg: Math.round(gymVolumeKg),
  };
}

/**
 * Compute progress percentage & current display value for any customizable Goal.
 * Handles weekly/monthly frequency, distance, elevation, body comp (higher or lower is better),
 * and strength 1RM targets.
 */
export function evaluateGoal(
  goal,
  { weekSummary, monthSummary, latestBodyScan, exerciseRecords = [] },
) {
  const target = Number(goal.target_value) || 0;
  const baseline =
    goal.baseline_value != null ? Number(goal.baseline_value) : null;
  const direction = goal.direction || "at_least";

  let current = null;
  let periodLabel =
    goal.period === "weekly"
      ? "this week"
      : goal.period === "monthly"
        ? "this month"
        : "";

  if (goal.category === "activity") {
    const summary = goal.period === "monthly" ? monthSummary : weekSummary;
    const typeKey = String(goal.activity_type || "gym").toLowerCase();
    if (goal.metric === "distance_km") {
      current = Math.round((summary?.distanceByType?.[typeKey] || 0) * 10) / 10;
    } else if (goal.metric === "elevation_gain_m") {
      current = Math.round(summary?.elevationByType?.[typeKey] || 0);
    } else if (goal.metric === "minutes") {
      current = Math.round(summary?.minutesByType?.[typeKey] || 0);
    } else {
      current = summary?.counts?.[typeKey] || 0;
    }
  } else if (goal.category === "body_comp") {
    if (latestBodyScan && latestBodyScan[goal.metric] != null) {
      current = Number(latestBodyScan[goal.metric]);
    }
  } else if (goal.category === "strength") {
    const rec = exerciseRecords.find((r) => r.slug === goal.metric);
    current = rec ? Number(rec.est1RM) : null;
  } else if (goal.category === "custom") {
    current = baseline ?? 0;
  }

  let pct = 0;
  let met = false;

  if (current != null && target > 0) {
    if (direction === "at_most") {
      if (current <= target) {
        pct = 100;
        met = true;
      } else if (baseline != null && baseline > target) {
        pct = Math.max(
          0,
          Math.min(
            100,
            Math.round(((baseline - current) / (baseline - target)) * 100),
          ),
        );
      } else {
        pct = 0;
      }
    } else {
      if (current >= target) {
        pct = 100;
        met = true;
      } else if (
        baseline != null &&
        target > baseline &&
        goal.category === "body_comp"
      ) {
        pct = Math.max(
          0,
          Math.min(
            100,
            Math.round(((current - baseline) / (target - baseline)) * 100),
          ),
        );
      } else {
        pct = Math.max(0, Math.min(100, Math.round((current / target) * 100)));
      }
    }
  }

  return { current, target, baseline, pct, met, periodLabel };
}

/**
 * Latest body metrics and their change since the previous reading of each metric.
 * A weight-only weigh-in keeps body fat, muscle etc. from the last scan that measured them.
 */
export function computeBodyCompDeltas(scans = []) {
  if (!scans || scans.length === 0)
    return { latest: null, previous: null, baseline: null, deltas: null };
  const sorted = [...scans].sort(
    (a, b) => new Date(b.measured_at) - new Date(a.measured_at),
  );
  const latest = { ...sorted[0] };
  for (const field of [
    "body_fat_pct",
    "skeletal_muscle_kg",
    "visceral_fat",
    "bmr_kcal",
  ]) {
    latest[field] = sorted.find((s) => s[field] != null)?.[field] ?? null;
  }
  const previous = sorted.length > 1 ? sorted[1] : null;
  const baseline = sorted.length > 1 ? sorted[sorted.length - 1] : null;

  const diff = (field) => {
    const [newest, older] = sorted.filter((s) => s[field] != null);
    if (!older) return null;
    return Math.round((Number(newest[field]) - Number(older[field])) * 10) / 10;
  };

  const deltas = previous
    ? {
        weight_kg: diff("weight_kg"),
        body_fat_pct: diff("body_fat_pct"),
        skeletal_muscle_kg: diff("skeletal_muscle_kg"),
        visceral_fat: diff("visceral_fat"),
      }
    : null;

  return { latest, previous, baseline, deltas };
}

/**
 * Build a 7-day rolling or current-week grid counting ALL activities (gym + badminton + trek + run + custom).
 */
export function buildWeekActivityGrid({
  workoutSessions = [],
  activities = [],
  now = new Date(),
  weekStartsOn = "monday",
}) {
  const weekStart = startOfLocalWeek(now, weekStartsOn);
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayStr = startOfLocalDay(now).toDateString();

  return Array.from({ length: 7 }, (_, i) => {
    const start = new Date(weekStart);
    start.setDate(weekStart.getDate() + i);
    const end = new Date(start.getTime() + DAY_MS);
    const types = new Set();
    const minutesByType = {};
    let count = 0;
    let minutes = 0;
    const add = (type, item) => {
      const itemMinutes = (Number(item.duration_sec) || 0) / 60;
      types.add(type);
      minutesByType[type] = (minutesByType[type] || 0) + itemMinutes;
      count += 1;
      minutes += itemMinutes;
    };

    for (const w of workoutSessions) {
      if (isWithinRange(w.started_at, start, end)) add("gym", w);
    }
    for (const a of activities) {
      if (isWithinRange(a.started_at, start, end))
        add(String(a.activity_type || "other").toLowerCase(), a);
    }

    return {
      date: start,
      iso: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
      dayLabel: dayNames[start.getDay()],
      dayNum: start.getDate(),
      isToday: start.toDateString() === todayStr,
      count,
      minutes: Math.round(minutes),
      minutesByType,
      types: Array.from(types),
    };
  });
}

/**
 * Suggest the next routine in rotation based on the most recent completed workout.
 */
export function pickNextRoutine(routines = [], workoutSessions = []) {
  if (!routines || routines.length === 0) return null;
  const ordered = [...routines].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );
  const mainSplits = ordered.filter(
    (r) => r.slug !== "full_body" && r.slug !== "freestyle",
  );
  const pool = mainSplits.length > 0 ? mainSplits : ordered;

  if (!workoutSessions || workoutSessions.length === 0) return pool[0];

  const latest = [...workoutSessions].sort(
    (a, b) => new Date(b.started_at) - new Date(a.started_at),
  )[0];
  const lastIdx = pool.findIndex(
    (r) => r.id === latest.routine_id || r.title === latest.title,
  );
  if (lastIdx === -1) return pool[0];
  return pool[(lastIdx + 1) % pool.length];
}

/**
 * Format duration in seconds cleanly ("1h 12m", "45m", "04:30").
 */
export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s === 0) return "0m";
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export function formatTimerClock(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function formatWeight(kg, unit = "kg") {
  const n = Number(kg);
  if (!Number.isFinite(n)) return "—";
  if (unit === "lb") return `${Math.round(n * 2.20462 * 10) / 10} lb`;
  return `${Math.round(n * 10) / 10} kg`;
}

export function calculatePlates(targetWeight, barWeight = 20) {
  const netWeight = Math.max(0, Number(targetWeight) - Number(barWeight));
  const perSide = Math.round((netWeight / 2) * 100) / 100;
  let remaining = perSide;
  const standardPlates = [25, 20, 15, 10, 5, 2.5, 1.25];
  const breakdown = [];

  for (const p of standardPlates) {
    if (remaining >= p) {
      const count = Math.floor(remaining / p);
      for (let i = 0; i < count; i += 1) breakdown.push(p);
      remaining = Math.round((remaining - count * p) * 100) / 100;
    }
  }

  return { perSide, breakdown, remainder: remaining };
}
