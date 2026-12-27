/** Decides which place, light and body notes the Overview scene shows. */

import { getActivityMeta } from "../data/defaults.js";
import { todayIsoKey } from "./coach.js";

const PLAN_PLACES = {
  workout: "gym",
  badminton: "court",
  trekking: "trail",
};
const SPORT_PLACES = {
  gym: "gym",
  badminton: "court",
  trekking: "trail",
  running: "trail",
  walking: "trail",
  cycling: "trail",
};

export const placeForPlan = (kind) => PLAN_PLACES[kind] || "camp";

/** The place of the longest session that day; a day without one is a rest day. */
export function placeForDay(sessions) {
  const [longest] = [...sessions].sort(
    (a, b) => (Number(b.duration_sec) || 0) - (Number(a.duration_sec) || 0),
  );
  if (!longest) return "camp";
  return SPORT_PLACES[longest.activity_type || "gym"] || "camp";
}

export function airFor(date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 9) return "morning";
  if (hour >= 9 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "evening";
  return "night";
}

const SPORT_MUSCLES = {
  badminton: ["Legs"],
  trekking: ["Legs"],
  running: ["Legs"],
  cycling: ["Legs"],
  swimming: ["Shoulders", "Back"],
};
const ALL_MUSCLES = ["Chest", "Back", "Shoulders", "Arms", "Core", "Legs"];
const WORKED_HOURS = 48;

/** Newest first. Gym time from a watch says nothing about muscles, so it adds none. */
export function recentMuscles({
  workoutSessions = [],
  workoutSets = [],
  activities = [],
  now = new Date(),
}) {
  const isRecent = (s) => {
    const hours = (now - new Date(s.started_at)) / 3600000;
    return hours >= 0 && hours < WORKED_HOURS;
  };
  const worked = [
    ...workoutSessions.filter(isRecent).map((s) => ({
      started_at: s.started_at,
      source: s.title,
      muscles: workoutSets
        .filter((set) => set.session_id === s.id && !set.is_warmup)
        .flatMap((set) =>
          set.category === "Full Body" ? ALL_MUSCLES : [set.category],
        ),
    })),
    ...activities.filter(isRecent).map((a) => ({
      started_at: a.started_at,
      source: getActivityMeta(a.activity_type).label,
      muscles: SPORT_MUSCLES[a.activity_type] || [],
    })),
  ].sort((a, b) => new Date(b.started_at) - new Date(a.started_at));

  const found = new Map();
  for (const { muscles, source, started_at } of worked)
    for (const name of muscles)
      if (ALL_MUSCLES.includes(name) && !found.has(name))
        found.set(name, { name, source, started_at });
  return [...found.values()];
}

function whenLabel(startedAt, now, isPast) {
  const key = todayIsoKey(new Date(startedAt));
  if (key === todayIsoKey(now)) return isPast ? "that day" : "today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === todayIsoKey(yesterday))
    return isPast ? "the day before" : "yesterday";
  return isPast ? "2 days before" : "2 days ago";
}

/** At most three notes, each tied to a spot on the body. */
export function buildPins({
  signals = [],
  muscles = [],
  now = new Date(),
  isPast = false,
}) {
  const byKey = Object.fromEntries(signals.map((s) => [s.key, s]));
  const { sleep, rhr, training } = byKey;
  const pins = [];

  pins.push(
    sleep
      ? {
          spot: "head",
          value: `${sleep.value} sleep`,
          note: sleep.isToday
            ? sleep.normal
              ? `usual ${sleep.normal}`
              : "learning your usual"
            : "the night before",
          status: sleep.status,
        }
      : {
          spot: "head",
          value: "Sleep missing",
          note: isPast ? "not recorded" : "wear the watch to bed",
          status: "learning",
        },
  );

  if (rhr) {
    const diff = rhr.usual == null ? null : Math.round(rhr.amount - rhr.usual);
    pins.push({
      spot: "heart",
      value: rhr.value,
      note:
        diff == null
          ? "learning your normal"
          : diff === 0
            ? "your normal pulse"
            : `${Math.abs(diff)} ${diff > 0 ? "above" : "below"} normal`,
      status: rhr.status,
    });
  }

  if (muscles.length > 0) {
    const [latest] = muscles;
    const same = muscles.filter((m) => m.started_at === latest.started_at);
    pins.push({
      spot: latest.name,
      value: `${same
        .slice(0, 2)
        .map((m, i) => (i === 0 ? m.name : m.name.toLowerCase()))
        .join(" and ")} worked`,
      note: `${latest.source} ${whenLabel(latest.started_at, now, isPast)}`,
      status: "worked",
    });
  } else if (training) {
    pins.push({
      spot: "Legs",
      value: `${training.value} active`,
      note: training.normal ? `usual week ${training.normal}` : "last 7 days",
      status: training.status,
    });
  }
  return pins;
}
