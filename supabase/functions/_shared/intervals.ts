/**
 * Pure Intervals.icu mapping helpers.
 * Zero Deno-only APIs so unit tests can import directly via `node --test`.
 */

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-watch-token",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

export function mapIntervalsType(type) {
  const raw = String(type || "").toLowerCase();
  switch (raw) {
    case "hike":
    case "snowshoe":
      return "trekking";
    case "walk":
      return "walking";
    case "badminton":
    case "squash":
    case "racquetball":
    case "pickleball":
    case "tabletennis":
    case "tennis":
      return "badminton";
    case "run":
    case "trailrun":
    case "virtualrun":
      return "running";
    case "ride":
    case "mountainbikeride":
    case "gravelride":
    case "ebikeride":
    case "virtualride":
      return "cycling";
    case "swim":
    case "openwaterswim":
      return "swimming";
    case "yoga":
    case "pilates":
    case "stretching":
      return "yoga";
    case "weighttraining":
    case "crossfit":
      return "skip_strength";
    default:
      return raw || "other";
  }
}

export function mapIntervalsActivity(
  act,
  userId,
  { includeStrength = false } = {},
) {
  // Skip blank stub rows (e.g., third-party restricted records without metrics)
  if (!act?.id) return null;
  const movingSec = Number(act?.moving_time ?? act?.elapsed_time ?? 0);
  const distM = Number(act?.distance ?? 0);
  if (movingSec <= 0 && distM <= 0) return null;

  const mapped = mapIntervalsType(act?.type);
  if (mapped === "skip_strength" && !includeStrength) return null;
  // The watch labels short uphill walks as hikes, which would complete a monthly trek goal
  const isShortHike = mapped === "trekking" && movingSec < 3600;
  const finalType =
    mapped === "skip_strength" ? "gym" : isShortHike ? "walking" : mapped;

  const distKm = distM > 0 ? Math.round((distM / 1000) * 100) / 100 : null;
  const elevM = act?.total_elevation_gain
    ? Math.round(Number(act.total_elevation_gain))
    : null;
  const avgHr = act?.average_heartrate
    ? Math.round(Number(act.average_heartrate))
    : null;
  const peakHr = act?.max_heartrate
    ? Math.round(Number(act.max_heartrate))
    : null;
  const cals = act?.calories ? Math.round(Number(act.calories)) : null;

  return {
    user_id: userId,
    activity_type: finalType,
    title: String(act?.name || `${finalType} (Zepp)`).slice(0, 140),
    started_at:
      act?.start_date || act?.start_date_local || new Date().toISOString(),
    duration_sec: Math.max(0, Math.round(movingSec)),
    distance_km: distKm,
    elevation_gain_m: elevM && elevM > 0 ? elevM : null,
    calories: cals && cals > 0 ? cals : null,
    avg_hr: avgHr && avgHr >= 30 && avgHr <= 240 ? avgHr : null,
    peak_hr: peakHr && peakHr >= 30 && peakHr <= 240 ? peakHr : null,
    notes: String(act?.description || "").slice(0, 1000),
    metadata: {
      intervals_type: act?.type || "",
      intervals_source: act?.source || "",
      intervals_id: String(act.id),
    },
    source: "zepp",
    external_id: `icu_${act.id}`,
  };
}

/** Average `values` into at most `maxPoints` evenly sized buckets, skipping gaps. */
function downsampleHeartRate(times, values, maxPoints = 120) {
  const size = Math.max(1, Math.ceil(values.length / maxPoints));
  const points = [];
  for (let i = 0; i < values.length; i += size) {
    const chunk = values.slice(i, i + size).filter((v) => Number(v) > 0);
    if (chunk.length === 0) continue;
    points.push({
      min: Math.round((Number(times[i] ?? i) / 60) * 10) / 10,
      bpm: Math.round(chunk.reduce((s, v) => s + Number(v), 0) / chunk.length),
    });
  }
  return points;
}

/** One activity with its heart rate chart, zones and route, small enough for a phone. */
export function mapIntervalsDetail(act, streams, map) {
  const num = (v, digits = 0) => {
    const n = Number(v);
    if (v == null || !Number.isFinite(n) || n <= 0) return null;
    return Math.round(n * 10 ** digits) / 10 ** digits;
  };
  const stream = (type) =>
    (Array.isArray(streams) ? streams : []).find((s) => s?.type === type)
      ?.data || [];

  // Intervals.icu stores the upper heart rate limit of each zone
  const limits = Array.isArray(act?.icu_hr_zones) ? act.icu_hr_zones : [];
  const secs = Array.isArray(act?.icu_hr_zone_times)
    ? act.icu_hr_zone_times
    : [];
  const zones =
    secs.some((s) => Number(s) > 0) && limits.length > 0
      ? limits.map((high, i) => ({
          zone: i + 1,
          low: i === 0 ? null : Number(limits[i - 1]) + 1,
          high: Number(high),
          sec: Math.round(Number(secs[i]) || 0),
        }))
      : [];

  const latlngs = (Array.isArray(map?.latlngs) ? map.latlngs : []).filter(
    (p) => Array.isArray(p) && p[0] != null && p[1] != null,
  );
  const step = Math.max(1, Math.ceil(latlngs.length / 200));

  return {
    training_load: num(act?.icu_training_load),
    hr_drop: num(act?.icu_hrr?.hrr),
    avg_speed_kmh: num(Number(act?.average_speed) * 3.6, 1),
    heart_rate: downsampleHeartRate(stream("time"), stream("heartrate")),
    zones,
    route: latlngs
      .filter((_, i) => i % step === 0)
      .map(([lat, lon]) => ({ lat, lon })),
  };
}

export function mapIntervalsWellness(row, userId) {
  if (!row?.id || !/^\d{4}-\d{2}-\d{2}$/.test(String(row.id))) return null;
  const sleepMin =
    row.sleepSecs != null ? Math.round(Number(row.sleepSecs) / 60) : null;
  const hasAnyMetric =
    row.restingHR != null ||
    row.hrv != null ||
    sleepMin != null ||
    row.sleepScore != null ||
    row.steps != null;

  if (!hasAnyMetric) return null;

  return {
    user_id: userId,
    wellness_date: String(row.id),
    recorded_at: `${row.id}T12:00:00Z`,
    device: "Amazfit T-Rex 3 (via Intervals.icu)",
    resting_hr:
      row.restingHR != null ? Math.round(Number(row.restingHR)) : null,
    hrv: row.hrv != null ? Math.round(Number(row.hrv) * 10) / 10 : null,
    sleep_score:
      row.sleepScore != null ? Math.round(Number(row.sleepScore)) : null,
    sleep_total_min: sleepMin,
    steps: row.steps != null ? Math.round(Number(row.steps)) : null,
    ctl: row.ctl != null ? Math.round(Number(row.ctl) * 10) / 10 : null,
    atl: row.atl != null ? Math.round(Number(row.atl) * 10) / 10 : null,
    raw_payload: row,
  };
}
