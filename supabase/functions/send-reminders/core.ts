/**
 * What a reminder says and when it is due. No Deno APIs, so `node --test` can run it.
 */

import { isHardSession, type Session } from "./hard.ts";

export type Subscription = {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
  remind_hour: number;
  time_zone: string;
  tone: "playful" | "gentle";
  last_sent_on: string | null;
};

export type History = {
  activities: Session[];
  workoutSessions: Session[];
  telemetry: { wellness_date: string; sleep_total_min: number | null }[];
  gymTarget: number;
  weekStartsOn: string;
};

export type Message = { title: string; body: string };

const TITLES = {
  playful: {
    rest: "Rest day",
    lazy: "Feeling lazy?",
    pending: "Still pending",
    done: "Look at you",
  },
  gentle: {
    rest: "Rest day",
    lazy: "Hello again",
    pending: "This week",
    done: "Well done",
  },
};

export const MESSAGES = {
  playful: {
    rest: [
      "Your muscles have filed a complaint about yesterday. Rest today.",
      "Even phones need charging. Today is a rest day.",
      "Yesterday was a big one. Your coach has approved the sofa.",
    ],
    lazy: [
      "Your shoes are starting to think you moved out.",
      "The dumbbells asked about you. Awkward.",
      "You and the sofa are getting serious. Time for a short break from each other.",
      "Ten minutes. That is less than it takes to choose what to watch.",
    ],
    pending: [
      "{left} to go, {time}. Plenty of time, not plenty of excuses.",
      "Your weekly target called. {left} still pending, {time}.",
      "Future you says thanks in advance. {left} left, {time}.",
    ],
    done: [
      "Weekly target done. You may now brag.",
      "Target smashed. Walk a little taller today.",
    ],
  },
  gentle: {
    rest: [
      "Yesterday asked a lot of you. A quiet day will help you recover.",
      "Take it easy today. Rest is part of training.",
    ],
    lazy: [
      "It has been a few days. A short walk is a lovely way to start again.",
      "Ten gentle minutes today would be plenty.",
    ],
    pending: [
      "{left} to go, {time}. Whenever it suits you.",
      "A little movement today? {left} left, {time}.",
    ],
    done: ["You reached your goal for the week. Well done."],
  },
};

const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;

/** The server only ever calls the browsers' own push services. */
export function isPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

/** Date, hour and weekday (0 is Sunday) where the person is. */
export function localParts(at: number | string | Date, timeZone: string) {
  let format: Intl.DateTimeFormat;
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  };
  try {
    format = new Intl.DateTimeFormat("en-CA", { ...options, timeZone });
  } catch {
    format = new Intl.DateTimeFormat("en-CA", {
      ...options,
      timeZone: "UTC",
    });
  }
  const part = Object.fromEntries(
    format.formatToParts(new Date(at)).map((p) => [p.type, p.value]),
  );
  const date = `${part.year}-${part.month}-${part.day}`;
  return {
    date,
    hour: Number(part.hour),
    weekday: new Date(`${date}T12:00:00Z`).getUTCDay(),
  };
}

/** Due from the chosen hour, once a day; the window covers a late or missed run. */
export function isDue(sub: Subscription, now: number) {
  const { date, hour } = localParts(now, sub.time_zone);
  return (
    hour >= sub.remind_hour &&
    hour < sub.remind_hour + 3 &&
    sub.last_sent_on !== date
  );
}

const dayNumber = (date: string) =>
  Math.round(Date.parse(`${date}T00:00:00Z`) / 86400000);

/** One message for today, or null when there is nothing worth saying. */
export function pickMessage(
  history: History,
  { now, timeZone, tone }: { now: number; timeZone: string; tone: string },
): Message | null {
  const style = tone === "gentle" ? "gentle" : "playful";
  const here = localParts(now, timeZone);
  const today = dayNumber(here.date);
  const dayOf = (s: Session) =>
    dayNumber(localParts(s.started_at || 0, timeZone).date);
  const say = (
    kind: keyof (typeof MESSAGES)["playful"],
    values: Record<string, string> = {},
  ): Message => {
    const list = MESSAGES[style][kind];
    return {
      title: TITLES[style][kind],
      body: list[today % list.length].replace(
        /\{(\w+)\}/g,
        (_, key) => values[key],
      ),
    };
  };

  // Short watch recordings are not exercise
  const moved = [
    ...history.workoutSessions,
    ...history.activities.filter(
      (a) => (a.duration_sec || 0) >= 1200 || !a.avg_hr,
    ),
  ].filter((s) => dayOf(s) <= today);
  const gymDays = new Set(
    [
      ...history.workoutSessions,
      ...history.activities.filter(
        (a) => a.activity_type === "gym" && (a.duration_sec || 0) >= 1200,
      ),
    ]
      .map(dayOf)
      .filter((d) => d <= today),
  );
  const sinceWeekStart =
    history.weekStartsOn === "sunday" ? here.weekday : (here.weekday + 6) % 7;
  const done = [...gymDays].filter((d) => d >= today - sinceWeekStart).length;
  const target = history.gymTarget;

  if (moved.some((s) => dayOf(s) === today))
    // Never nag after exercise; cheer only on the day the target is reached
    return gymDays.has(today) && done === target ? say("done") : null;

  const night = history.telemetry.find((t) => t.wellness_date === here.date);
  const sleptLittle =
    night?.sleep_total_min != null && night.sleep_total_min < 360;
  const hardYesterday = history.activities.some(
    (a) => dayOf(a) === today - 1 && isHardSession(a, history.activities),
  );
  if (sleptLittle || hardYesterday) return say("rest");

  const last = Math.max(...moved.map(dayOf));
  if (today - last >= 3) return say("lazy");

  const left = target - done;
  if (left <= 0 || gymDays.has(today - 1)) return null;
  const days = 7 - sinceWeekStart;
  return say("pending", {
    left: left === 1 ? "1 workout" : `${left} workouts`,
    time: days === 1 ? "last day of the week" : `${days} days left`,
  });
}

export const testMessage = (tone: string): Message =>
  tone === "gentle"
    ? { title: "fitnessOS", body: "Reminders work on this device." }
    : {
        title: "fitnessOS",
        body: "It works. Now you have no excuse to miss a reminder.",
      };

type Deps = {
  now: number;
  subscriptions: () => Promise<Subscription[]>;
  history: (userId: string) => Promise<History>;
  claim: (sub: Subscription, date: string) => Promise<boolean>;
  send: (sub: Subscription, message: Message) => Promise<number>;
  remove: (endpoint: string) => Promise<unknown>;
};

/** Sends what is due. One person's failure never stops the others. */
export async function runDue(deps: Deps) {
  let sent = 0;
  let failed = 0;
  for (const sub of await deps.subscriptions()) {
    if (!isDue(sub, deps.now) || !isPushEndpoint(sub.endpoint)) continue;
    try {
      const message = pickMessage(await deps.history(sub.user_id), {
        now: deps.now,
        timeZone: sub.time_zone,
        tone: sub.tone,
      });
      if (!message) continue;
      // Marked first, so two runs at once cannot both send
      const date = localParts(deps.now, sub.time_zone).date;
      if (!(await deps.claim(sub, date))) continue;
      const status = await deps.send(sub, message);
      // The device removed the permission or the app
      if (status === 404 || status === 410) await deps.remove(sub.endpoint);
      else if (status >= 300) failed += 1;
      else sent += 1;
    } catch (err) {
      failed += 1;
      console.error("Reminder failed:", err);
    }
  }
  return { sent, failed };
}
