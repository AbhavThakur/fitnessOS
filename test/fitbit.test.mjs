import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mapDays,
  mapExercise,
  mapExerciseType,
  runAction,
} from "../supabase/functions/fitbit-sync/core.ts";
import { readGoogleReturn } from "../src/lib/googleReturn.js";
import { dropLoggedWatchGym, isTrainingActivity } from "../src/lib/metrics.js";

const NOW = Date.parse("2026-12-27T10:00:00Z");
const SCOPE = "https://www.googleapis.com/auth/googlehealth.";
const ALL = `${SCOPE}sleep.readonly ${SCOPE}activity_and_fitness.readonly`;

const walk = (over = {}) => ({
  dataPointName: "users/1/dataTypes/exercise/dataPoints/77",
  exercise: {
    interval: {
      startTime: "2026-12-26T08:00:00Z",
      endTime: "2026-12-26T08:35:00Z",
    },
    exerciseType: "WALKING",
    displayName: "Walk",
    activeDuration: "1800s",
    metricsSummary: {
      caloriesKcal: 140.4,
      distanceMillimeters: 2500000,
      averageHeartRateBeatsPerMinute: "104",
    },
    ...over,
  },
});
const night = (endTime, minutesAsleep, mainSleep, endUtcOffset = "0s") => ({
  sleep: {
    interval: { endTime, endUtcOffset },
    summary: { minutesAsleep },
    metadata: { mainSleep },
  },
});

/** Google and the database, both in memory. */
function setup({ row = null, answers = {} } = {}) {
  const calls = [];
  const saved = { activities: [], days: [] };
  const box = { row };
  const reply = (body, status = 200) =>
    new Response(JSON.stringify(body), { status });
  const ctx = {
    clientId: "id",
    clientSecret: "secret",
    userId: "u1",
    now: NOW,
    fetch: async (address, options = {}) => {
      const url = new URL(address);
      calls.push({ url, options });
      const key = Object.keys(answers).find((k) => url.pathname.includes(k));
      return key ? reply(...[].concat(answers[key])) : reply({});
    },
    store: {
      load: async () => box.row,
      save: async (patch) => (box.row = { ...box.row, ...patch }),
      clear: async () => (box.row = null),
      saveActivities: async (rows) => saved.activities.push(...rows),
      saveDays: async (rows) => saved.days.push(...rows),
    },
  };
  return { ctx, calls, saved, box };
}

test("mapExercise: a Fitbit walk becomes an activity", () => {
  const a = mapExercise(walk(), "u1");
  assert.equal(a.activity_type, "walking");
  assert.equal(a.duration_sec, 1800);
  assert.equal(a.distance_km, 2.5);
  assert.equal(a.calories, 140);
  assert.equal(a.avg_hr, 104);
  assert.equal(a.elevation_gain_m, null);
  assert.equal(a.external_id, "fitbit_77");
});

test("mapExercise: short hikes are walks, and broken points are skipped", () => {
  assert.equal(
    mapExercise(walk({ exerciseType: "HIKING" }), "u1").activity_type,
    "walking",
  );
  assert.equal(
    mapExercise(walk({ exerciseType: "HIKING", activeDuration: "7200s" }), "u1")
      .activity_type,
    "trekking",
  );
  assert.equal(mapExercise({ exercise: {} }, "u1"), null);
  assert.equal(mapExerciseType("YOGA_VINYASA"), "yoga");
  assert.equal(mapExerciseType("ZUMBA"), "zumba");
});

test("mapDays: uses the main sleep on the local wake-up day", () => {
  const [day, ...rest] = mapDays(
    {
      sleep: [
        night("2026-12-26T14:00:00Z", "480", false, "19800s"),
        // 07:00 in India is still the evening before in UTC
        night("2026-12-26T01:30:00Z", "407", true, "19800s"),
      ],
      steps: [
        {
          civilStartTime: { date: { year: 2026, month: 12, day: 26 } },
          steps: { countSum: "8123" },
        },
        { civilStartTime: { date: { year: 2026, month: 12, day: 25 } } },
      ],
      heart: [
        {
          dailyRestingHeartRate: {
            date: { year: 2026, month: 12, day: 26 },
            beatsPerMinute: "62",
          },
        },
      ],
      hrv: [
        {
          dailyHeartRateVariability: {
            date: { year: 2026, month: 12, day: 26 },
            averageHeartRateVariabilityMilliseconds: 35.24,
          },
        },
      ],
    },
    "u1",
  );
  assert.deepEqual(rest, []);
  assert.equal(day.wellness_date, "2026-12-26");
  assert.equal(day.sleep_total_min, 407);
  assert.equal(day.steps, 8123);
  assert.equal(day.resting_hr, 62);
  assert.equal(day.hrv, 35.2);
});

test("status: says so when the server has no Google keys", async () => {
  const { ctx } = setup();
  const off = { ...ctx, clientSecret: "" };
  assert.equal((await runAction("status", {}, off)).available, false);
  await assert.rejects(runAction("start", {}, off), /not set up/);
  assert.deepEqual(await runAction("status", {}, ctx), {
    available: true,
    connected: false,
    lastSyncedAt: null,
  });
});

test("connect: only the person who started the sign-in can finish it", async () => {
  const { ctx, calls, box } = setup({
    answers: {
      "/token": { access_token: "a", refresh_token: "r", scope: ALL },
    },
  });
  const { url } = await runAction(
    "start",
    { redirectUri: "https://app.example/" },
    ctx,
  );
  const state = new URL(url).searchParams.get("state");
  assert.equal(new URL(url).searchParams.get("access_type"), "offline");

  await assert.rejects(
    runAction("finish", { state: "fitbit-other", code: "c" }, ctx),
    /too old/,
  );
  await assert.rejects(
    runAction(
      "finish",
      { state, code: "c" },
      { ...ctx, now: NOW + 11 * 60000 },
    ),
    /too old/,
  );
  assert.equal(calls.length, 0);

  await runAction("finish", { state, code: "c" }, ctx);
  assert.equal(box.row.refresh_token, "r");
  assert.equal(
    calls[0].options.body.get("redirect_uri"),
    "https://app.example/",
  );
  // The same answer does not work twice
  await assert.rejects(runAction("finish", { state, code: "c" }, ctx));
});

test("connect: explains a missing Google Health profile and unticked boxes", async () => {
  const row = {
    oauth_state: "fitbit-1",
    oauth_expires_at: new Date(NOW + 1000).toISOString(),
  };
  const token = { access_token: "a", refresh_token: "r", scope: ALL };
  const unlinked = setup({
    row,
    answers: {
      "/token": token,
      "/identity": [
        [{ error: { details: [{ reason: "ACCOUNT_NOT_LINKED" }] } }, 400],
      ].flat(),
    },
  });
  await assert.rejects(
    runAction("finish", { state: "fitbit-1", code: "c" }, unlinked.ctx),
    /Google Health app/,
  );
  assert.equal(unlinked.box.row.refresh_token, undefined);

  const nothing = setup({
    row,
    answers: { "/token": { ...token, scope: "openid" } },
  });
  await assert.rejects(
    runAction("finish", { state: "fitbit-1", code: "c" }, nothing.ctx),
    /tick all the boxes/,
  );
});

test("sync: saves workouts and days, and keeps working when sleep is not shared", async () => {
  const { ctx, calls, saved, box } = setup({
    row: { refresh_token: "r" },
    answers: {
      "/token": { access_token: "a" },
      "/exercise/": { dataPoints: [walk()] },
      "/sleep/": [{ error: {} }, 403],
      "/steps/": {
        rollupDataPoints: [
          {
            civilStartTime: { date: { year: 2026, month: 12, day: 26 } },
            steps: { countSum: "5000" },
          },
        ],
      },
    },
  });
  const res = await runAction("sync", {}, ctx);
  assert.equal(res.activitiesCount, 1);
  assert.equal(res.isPartial, true);
  assert.equal(saved.days[0].steps, 5000);
  assert.equal(box.row.last_synced_at, "2026-12-27T10:00:00.000Z");

  const steps = calls.find((c) => c.url.pathname.includes("/steps/"));
  assert.deepEqual(JSON.parse(steps.options.body).range, {
    start: { date: { year: 2026, month: 10, day: 28 } },
    end: { date: { year: 2026, month: 12, day: 29 } },
  });
  const sleep = calls.find((c) => c.url.pathname.includes("/sleep/"));
  assert.equal(
    sleep.url.searchParams.get("filter"),
    'sleep.interval.civil_end_time >= "2026-10-28" AND sleep.interval.civil_end_time < "2026-12-29"',
  );
});

test("sync: a connection ended at Google asks to connect again", async () => {
  const { ctx, box } = setup({
    row: { refresh_token: "r" },
    answers: { "/token": [{ error: "invalid_grant" }, 400] },
  });
  await assert.rejects(runAction("sync", {}, ctx), /Connect your Fitbit again/);
  assert.equal((await runAction("status", {}, ctx)).connected, false);
  assert.equal(box.row.refresh_token, null);
});

test("disconnect: takes the access back at Google and forgets the token", async () => {
  const { ctx, calls, box } = setup({ row: { refresh_token: "r" } });
  await runAction("disconnect", {}, ctx);
  assert.match(calls[0].url.href, /revoke/);
  assert.equal(box.row, null);
});

test("readGoogleReturn: reacts only to its own answers", () => {
  assert.equal(readGoogleReturn("?code=abc"), null);
  assert.equal(readGoogleReturn("?code=abc&state=other"), null);
  assert.deepEqual(readGoogleReturn("?state=fitbit-1&code=abc"), {
    state: "fitbit-1",
    code: "abc",
    error: null,
  });
  assert.equal(
    readGoogleReturn("?error=access_denied&state=fitbit-1").error,
    "access_denied",
  );
});

test("Fitbit rows follow the same rules as other watches", () => {
  const gym = {
    source: "fitbit",
    activity_type: "gym",
    started_at: "2026-12-26T08:00:00Z",
    duration_sec: 3000,
  };
  assert.equal(isTrainingActivity({ ...gym, duration_sec: 300 }), false);
  assert.equal(isTrainingActivity(gym), true);
  assert.deepEqual(
    dropLoggedWatchGym([gym], [{ started_at: gym.started_at }]),
    [],
  );
});
