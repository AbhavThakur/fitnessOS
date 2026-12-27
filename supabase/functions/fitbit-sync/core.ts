/**
 * Fitbit and Pixel Watch data through the Google Health API.
 * Zero Deno-only APIs so unit tests can import directly via `node --test`.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const API_URL = "https://health.googleapis.com/v4/users/me";

const SCOPE_BASE = "https://www.googleapis.com/auth/googlehealth.";
const SCOPES = [
  "activity_and_fitness",
  "health_metrics_and_measurements",
  "sleep",
].map((name) => `${SCOPE_BASE}${name}.readonly`);

const DAY_MS = 86400000;
const FIRST_SYNC_DAYS = 60;
// Google adds up steps over at most 90 days per request
const MAX_SYNC_DAYS = 85;
const MAX_PAGES = 10;
const STATE_MS = 10 * 60000;

const NOT_LINKED =
  "This Google account has no Google Health data. Open the Google Health app, sign in with this Google account, then connect again.";
const NOTHING_SHARED =
  "Google did not share any health data. Connect again and tick all the boxes.";

/** An error whose message is meant for the person using the app. */
export class UserError extends Error {}

const TYPES = {
  trekking: ["HIKING", "BACKPACKING", "MOUNTAINEERING", "SNOWSHOEING"],
  walking: [
    "WALKING",
    "POWER_WALKING",
    "NORDIC_WALKING",
    "DOG_WALKING",
    "TREADMILL_WALK",
    "INCLINE_WALK",
    "STROLLER_WALK",
    "WALK_WITH_WEIGHTS",
  ],
  badminton: [
    "BADMINTON",
    "SQUASH",
    "RACQUETBALL",
    "PICKELBALL",
    "TABLE_TENNIS",
    "TENNIS",
    "PADEL",
  ],
  running: ["RUNNING", "TRAIL_RUN", "TRACK_RUN", "TREADMILL", "INCLINE_RUN"],
  cycling: [
    "BIKING",
    "OUTDOOR_BIKE",
    "MOUNTAIN_BIKE",
    "GRAVEL_BIKING",
    "ELECTRIC_BIKE",
    "STATIONARY_BIKE",
    "SPINNING",
  ],
  swimming: ["SWIMMING", "SWIMMING_POOL", "SWIMMING_OPEN_WATER"],
  yoga: ["PILATES", "MAT_PILATES", "STRETCHING"],
  gym: [
    "STRENGTH_TRAINING",
    "FUNCTIONAL_STRENGTH_TRAINING",
    "WEIGHTS",
    "WEIGHTLIFTING",
    "FREE_WEIGHTS",
    "WEIGHT_MACHINES",
    "POWERLIFTING",
    "BODY_WEIGHT",
    "CALISTHENICS",
    "RESISTANCE_BANDS",
    "CROSSFIT",
  ],
};

export function mapExerciseType(type) {
  const raw = String(type || "OTHER");
  if (raw.startsWith("YOGA")) return "yoga";
  const known = Object.keys(TYPES).find((key) => TYPES[key].includes(raw));
  return known || raw.toLowerCase();
}

/** Google sends whole numbers as text and leaves out what it does not know. */
function num(value, digits = 0) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return Math.round(Number(value) * 10 ** digits) / 10 ** digits;
}
const positive = (value) => (value > 0 ? value : null);

export function mapExercise(point, userId) {
  const ex = point?.exercise;
  const id = String(point?.dataPointName || point?.name || "")
    .split("/")
    .pop();
  const start = Date.parse(ex?.interval?.startTime);
  if (!id || Number.isNaN(start)) return null;

  const sec = Math.round(
    ex.activeDuration
      ? parseFloat(ex.activeDuration)
      : (Date.parse(ex.interval.endTime) - start) / 1000,
  );
  if (!(sec > 0)) return null;

  const mapped = mapExerciseType(ex.exerciseType);
  // Same rule as other watches: a short hike must not complete a monthly trek goal
  const type = mapped === "trekking" && sec < 3600 ? "walking" : mapped;
  const sum = ex.metricsSummary || {};
  const hr = num(sum.averageHeartRateBeatsPerMinute);

  return {
    user_id: userId,
    activity_type: type,
    title: String(ex.displayName || type).slice(0, 140),
    started_at: ex.interval.startTime,
    duration_sec: sec,
    distance_km: positive(num(Number(sum.distanceMillimeters) / 1e6, 2)),
    elevation_gain_m: positive(num(Number(sum.elevationGainMillimeters) / 1e3)),
    calories: positive(num(sum.caloriesKcal)),
    avg_hr: hr >= 30 && hr <= 240 ? hr : null,
    peak_hr: null,
    notes: String(ex.notes || "").slice(0, 1000),
    metadata: { fitbit_type: String(ex.exerciseType || "") },
    source: "fitbit",
    external_id: `fitbit_${id}`,
  };
}

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const dateParts = (iso) => {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
};
const partsToIso = (d) =>
  d?.year && d.month && d.day
    ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`
    : null;

/** One row per day. A night belongs to the day the person woke up on. */
export function mapDays({ sleep, steps, heart, hrv }, userId) {
  const days = {};
  const put = (date, field, value) => {
    if (!date || value == null) return;
    days[date] ||= {
      user_id: userId,
      wellness_date: date,
      recorded_at: `${date}T12:00:00Z`,
      device: "Fitbit",
      resting_hr: null,
      hrv: null,
      sleep_total_min: null,
      steps: null,
      raw_payload: { source: "google-health" },
    };
    days[date][field] = value;
  };

  const nights = {};
  for (const { sleep: s } of sleep) {
    const end = Date.parse(s?.interval?.endTime);
    const minutes = num(s?.summary?.minutesAsleep);
    if (Number.isNaN(end) || !(minutes > 0)) continue;
    const offsetMs = (parseFloat(s.interval.endUtcOffset) || 0) * 1000;
    const date = isoDate(end + offsetMs);
    const isMain = Boolean(s.metadata?.mainSleep);
    const best = nights[date];
    if (
      !best ||
      (isMain && !best.isMain) ||
      (isMain === best.isMain && minutes > best.minutes)
    )
      nights[date] = { isMain, minutes };
  }
  for (const [date, night] of Object.entries(nights))
    put(date, "sleep_total_min", night.minutes);

  // `steps` without a sum means worn but not walking; no `steps` means not worn
  for (const p of steps)
    if (p.steps)
      put(
        partsToIso(p.civilStartTime?.date),
        "steps",
        num(p.steps.countSum ?? 0),
      );
  for (const { dailyRestingHeartRate: r } of heart)
    put(partsToIso(r?.date), "resting_hr", num(r?.beatsPerMinute));
  for (const { dailyHeartRateVariability: v } of hrv)
    put(
      partsToIso(v?.date),
      "hrv",
      num(v?.averageHeartRateVariabilityMilliseconds, 1),
    );

  return Object.values(days);
}

async function readError(resp) {
  const body = await resp.json().catch(() => null);
  const isNotLinked = (body?.error?.details || []).some(
    (d) => d.reason === "ACCOUNT_NOT_LINKED",
  );
  return isNotLinked
    ? new UserError(NOT_LINKED)
    : new UserError(
        `Google Health did not answer (${resp.status}). Try again later.`,
      );
}

async function tokenRequest(ctx, params) {
  const resp = await ctx.fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: ctx.clientId,
      client_secret: ctx.clientSecret,
      ...params,
    }),
  });
  return { ok: resp.ok, ...(await resp.json().catch(() => ({}))) };
}

const revoke = (ctx, token) =>
  ctx
    .fetch(REVOKE_URL, { method: "POST", body: new URLSearchParams({ token }) })
    .catch(() => null);

async function start(ctx, body) {
  const redirectUri = String(body.redirectUri || "");
  const state = `fitbit-${crypto.randomUUID()}`;
  // Google itself refuses every address that is not registered for this app
  await ctx.store.save({
    oauth_state: state,
    oauth_expires_at: new Date(ctx.now + STATE_MS).toISOString(),
    redirect_uri: redirectUri,
  });
  const query = new URLSearchParams({
    client_id: ctx.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES.join(" "),
    state,
  });
  return { url: `${AUTH_URL}?${query}` };
}

async function finish(ctx, body) {
  const row = await ctx.store.load();
  const isValid =
    row?.oauth_state &&
    row.oauth_state === body.state &&
    Date.parse(row.oauth_expires_at) > ctx.now;
  if (!isValid)
    throw new UserError(
      "This sign-in is too old. Tap Connect with Google again.",
    );
  await ctx.store.save({ oauth_state: null, oauth_expires_at: null });

  const token = await tokenRequest(ctx, {
    grant_type: "authorization_code",
    code: String(body.code || ""),
    redirect_uri: row.redirect_uri,
  });
  if (!token.ok || !token.refresh_token)
    throw new UserError("Google did not finish the sign-in. Try again.");

  const granted = String(token.scope || "").split(" ");
  if (!SCOPES.some((s) => granted.includes(s))) {
    await revoke(ctx, token.refresh_token);
    throw new UserError(NOTHING_SHARED);
  }
  const identity = await ctx.fetch(`${API_URL}/identity`, {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (identity.status === 400) throw await readError(identity);

  await ctx.store.save({
    refresh_token: token.refresh_token,
    last_synced_at: null,
  });
  return { connected: true };
}

async function sync(ctx) {
  const row = await ctx.store.load();
  if (!row?.refresh_token) throw new UserError("Fitbit is not connected yet.");

  const token = await tokenRequest(ctx, {
    grant_type: "refresh_token",
    refresh_token: row.refresh_token,
  });
  if (token.error === "invalid_grant") {
    await ctx.store.save({ refresh_token: null });
    throw new UserError(
      "Google ended the connection. Connect your Fitbit again.",
    );
  }
  if (!token.ok) throw new UserError("Google did not answer. Try again later.");

  let refused = 0;
  const call = async (path, options = {}) => {
    const resp = await ctx.fetch(`${API_URL}/dataTypes/${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        "Content-Type": "application/json",
      },
    });
    // The person may share only a part, and the rest should still work
    if (resp.status === 403) {
      refused += 1;
      return {};
    }
    if (!resp.ok) throw await readError(resp);
    return resp.json();
  };

  const age = row.last_synced_at
    ? ctx.now - Date.parse(row.last_synced_at) + 7 * DAY_MS
    : FIRST_SYNC_DAYS * DAY_MS;
  const from = isoDate(ctx.now - Math.min(age, MAX_SYNC_DAYS * DAY_MS));
  // One day past the latest "today" anywhere, because the end is not included
  const to = isoDate(ctx.now + 14 * 3600000 + DAY_MS);

  const list = async (path, field) => {
    const points = [];
    let pageToken = "";
    for (let page = 0; page < MAX_PAGES; page++) {
      const query = new URLSearchParams({
        filter: `${field} >= "${from}" AND ${field} < "${to}"`,
      });
      if (pageToken) query.set("pageToken", pageToken);
      const res = await call(`${path}?${query}`);
      points.push(...(res.dataPoints || []));
      pageToken = res.nextPageToken || "";
      if (!pageToken) break;
    }
    return points;
  };

  const [exercise, sleep, heart, hrv, steps] = await Promise.all([
    list("exercise/dataPoints:reconcile", "exercise.interval.civil_start_time"),
    list("sleep/dataPoints:reconcile", "sleep.interval.civil_end_time"),
    list(
      "daily-resting-heart-rate/dataPoints",
      "daily_resting_heart_rate.date",
    ),
    list(
      "daily-heart-rate-variability/dataPoints",
      "daily_heart_rate_variability.date",
    ),
    call("steps/dataPoints:dailyRollUp", {
      method: "POST",
      body: JSON.stringify({
        range: {
          start: { date: dateParts(from) },
          end: { date: dateParts(to) },
        },
        windowSizeDays: 1,
      }),
    }).then((res) => res.rollupDataPoints || []),
  ]);
  if (refused === 5) throw new UserError(NOTHING_SHARED);

  const activities = exercise
    .map((p) => mapExercise(p, ctx.userId))
    .filter(Boolean);
  const days = mapDays({ sleep, steps, heart, hrv }, ctx.userId);
  if (activities.length > 0) await ctx.store.saveActivities(activities);
  if (days.length > 0) await ctx.store.saveDays(days);

  const lastSyncedAt = new Date(ctx.now).toISOString();
  await ctx.store.save({ last_synced_at: lastSyncedAt });
  return {
    synced: true,
    activitiesCount: activities.length,
    wellnessCount: days.length,
    isPartial: refused > 0,
    lastSyncedAt,
  };
}

/**
 * ctx: { clientId, clientSecret, userId, now, fetch, store }
 * store: { load, save, clear, saveActivities, saveDays }, all for this one user
 */
export async function runAction(action, body, ctx) {
  const isAvailable = Boolean(ctx.clientId && ctx.clientSecret);
  if (action === "status") {
    const row = isAvailable ? await ctx.store.load() : null;
    return {
      available: isAvailable,
      connected: Boolean(row?.refresh_token),
      lastSyncedAt: row?.last_synced_at || null,
    };
  }
  if (!isAvailable)
    throw new UserError("Fitbit is not set up on the server yet.");
  if (action === "start") return start(ctx, body);
  if (action === "finish") return finish(ctx, body);
  if (action === "sync") return sync(ctx);
  if (action === "disconnect") {
    const row = await ctx.store.load();
    if (row?.refresh_token) await revoke(ctx, row.refresh_token);
    await ctx.store.clear();
    return { connected: false };
  }
  throw new UserError(`Unknown action: ${action}`);
}
