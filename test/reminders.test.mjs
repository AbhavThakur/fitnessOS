import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  isDue,
  isPushEndpoint,
  MESSAGES,
  pickMessage,
  runDue,
} from "../supabase/functions/send-reminders/core.ts";
import { isHardSession } from "../supabase/functions/send-reminders/hard.ts";

const zone = "Asia/Kolkata";
// Thursday 24 Dec 2026, 18:05 in India
const now = Date.parse("2026-12-24T12:35:00Z");
const on = (day, extra = {}) => ({
  activity_type: "badminton",
  started_at: `2026-12-${String(day).padStart(2, "0")}T12:00:00Z`,
  duration_sec: 3600,
  avg_hr: 155,
  peak_hr: 184,
  ...extra,
});
const gym = (day) =>
  on(day, { activity_type: "gym", avg_hr: 95, peak_hr: 120 });
const history = (extra = {}) => ({
  activities: [],
  workoutSessions: [],
  telemetry: [],
  gymTarget: 3,
  weekStartsOn: "monday",
  ...extra,
});
const pick = (extra, tone = "playful") =>
  pickMessage(history(extra), { now, timeZone: zone, tone });

test("a usual badminton match is not a hard session, a much longer one is", () => {
  const usual = [8, 10, 14, 17, 19].map((d) => on(d));
  assert.equal(isHardSession(on(23), usual), false);
  assert.equal(isHardSession(on(23, { duration_sec: 6000 }), usual), true);
  // With little history the very high heart rate still counts
  assert.equal(isHardSession(on(23), usual.slice(0, 2)), true);
  assert.equal(
    isHardSession(on(23, { peak_hr: 150 }), usual.slice(0, 2)),
    false,
  );
});

test("pickMessage: rest after short sleep, lazy after three quiet days", () => {
  const rest = pick({
    activities: [on(20)],
    telemetry: [{ wellness_date: "2026-12-24", sleep_total_min: 300 }],
  });
  assert.equal(rest.title, "Rest day");
  assert.equal(pick({ activities: [on(20)] }).title, "Feeling lazy?");
  assert.equal(pick({ activities: [on(20)] }, "gentle").title, "Hello again");
  // Someone who has never logged anything is nudged too
  assert.equal(pick({}).title, "Feeling lazy?");
});

test("pickMessage: counts what is left of the week", () => {
  const message = pick({ activities: [gym(21), on(22)] });
  assert.equal(message.title, "Still pending");
  assert.match(message.body, /2 workouts/);
  assert.match(message.body, /4 days left/);
  assert.doesNotMatch(message.body, /[{}]|undefined/);
});

test("pickMessage: says nothing after exercise, except when the target is reached", () => {
  assert.equal(pick({ activities: [gym(24)] }), null);
  assert.equal(
    pick({ activities: [gym(21), gym(22), gym(24)] }).title,
    "Look at you",
  );
  // Reached earlier in the week: no nagging
  assert.equal(pick({ activities: [gym(21), gym(22), gym(23)] }), null);
});

test("every message is filled in and has no emoji", () => {
  for (const tone of Object.values(MESSAGES))
    for (const list of Object.values(tone))
      for (const line of list)
        assert.doesNotMatch(line, /\p{Extended_Pictographic}/u);
});

const sub = (extra = {}) => ({
  endpoint: "https://web.push.apple.com/abc",
  user_id: "u1",
  p256dh: "k",
  auth: "a",
  remind_hour: 18,
  time_zone: zone,
  tone: "playful",
  last_sent_on: null,
  ...extra,
});

test("isDue: from the chosen local hour, once a day", () => {
  assert.equal(isDue(sub(), now), true);
  assert.equal(isDue(sub({ remind_hour: 19 }), now), false);
  assert.equal(isDue(sub({ remind_hour: 9 }), now), false);
  assert.equal(isDue(sub({ last_sent_on: "2026-12-24" }), now), false);
  assert.equal(isDue(sub({ time_zone: "nonsense" }), now), false);
});

test("isPushEndpoint: only browsers' push services", () => {
  assert.ok(isPushEndpoint("https://fcm.googleapis.com/fcm/send/x"));
  assert.ok(isPushEndpoint("https://web.push.apple.com/x"));
  for (const bad of [
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com.evil.example/x",
    "https://169.254.169.254/latest",
    "not a url",
  ])
    assert.equal(isPushEndpoint(bad), false);
});

test("runDue: sends once, drops dead devices and survives one failure", async (t) => {
  t.mock.method(console, "error", () => {});
  const sent = [];
  const removed = [];
  const result = await runDue({
    now,
    subscriptions: async () => [
      sub(),
      sub({ endpoint: "https://fcm.googleapis.com/gone", user_id: "u2" }),
      sub({ endpoint: "https://fcm.googleapis.com/broken", user_id: "bad" }),
      sub({ endpoint: "https://evil.example/x" }),
      sub({ endpoint: "https://fcm.googleapis.com/taken", user_id: "u3" }),
    ],
    history: async (id) => {
      if (id === "bad") throw new Error("database away");
      return history();
    },
    claim: async (s) => s.user_id !== "u3",
    send: async (s) => {
      sent.push(s.user_id);
      return s.user_id === "u2" ? 410 : 201;
    },
    remove: async (endpoint) => removed.push(endpoint),
  });
  assert.deepEqual(sent, ["u1", "u2"]);
  assert.deepEqual(removed, ["https://fcm.googleapis.com/gone"]);
  assert.deepEqual(result, { sent: 1, failed: 1 });
});

test("service worker: shows the message and survives an unreadable one", async () => {
  const handlers = {};
  const shown = [];
  vm.runInNewContext(
    readFileSync(new URL("../public/push-sw.js", import.meta.url), "utf8"),
    {
      self: {
        addEventListener: (name, fn) => (handlers[name] = fn),
        registration: {
          showNotification: async (title, options) =>
            shown.push([title, options.body]),
        },
      },
    },
  );
  const push = (data) =>
    handlers.push({ data, waitUntil: (promise) => promise });
  push({ json: () => ({ title: "Rest day", body: "Sleep in." }) });
  push({
    json: () => {
      throw new Error("not json");
    },
  });
  assert.deepEqual(shown, [
    ["Rest day", "Sleep in."],
    ["fitnessOS", ""],
  ]);
});
