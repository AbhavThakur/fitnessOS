/**
 * Supabase Edge Function: intervals-sync
 *
 * Connects to the FREE Intervals.icu Personal API (Basic Auth: username "API_KEY",
 * password = user's personal key from Settings → Developer Settings) to sync:
 *   1. Completed Zepp / Amazfit T-Rex 3 workouts (Hikes, Badminton, Runs, etc.)
 *   2. Daily Wellness (Resting HR, HRV, Sleep duration/score, Steps, CTL, ATL)
 *
 * No paid subscription required. No external Edge Function secrets required.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  CORS_HEADERS,
  mapIntervalsActivity,
  mapIntervalsDetail,
  mapIntervalsWellness,
} from "../_shared/intervals.ts";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function icuAuthHeader(apiKey: string) {
  return `Basic ${btoa(`API_KEY:${apiKey}`)}`;
}

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer "))
    return json({ error: "Missing Authorization header" }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(supabaseUrl, serviceKey);
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "status");

  try {
    if (action === "status") {
      const { data: conn } = await admin
        .from("intervals_connections")
        .select(
          "athlete_id, last_synced_at, last_activities_count, last_wellness_count",
        )
        .eq("user_id", user.id)
        .maybeSingle();

      return json({
        connected: Boolean(conn),
        athleteId: conn?.athlete_id || null,
        lastSyncedAt: conn?.last_synced_at || null,
        lastActivitiesCount: conn?.last_activities_count ?? 0,
        lastWellnessCount: conn?.last_wellness_count ?? 0,
      });
    }

    if (action === "connect") {
      const apiKey = String(body.apiKey || "").trim();
      const athleteId = String(body.athleteId || "0").trim() || "0";
      if (apiKey.length < 8)
        return json(
          { error: "Enter your personal API key from Intervals.icu Settings." },
          400,
        );

      // Validate credentials live against Intervals.icu before saving
      const checkResp = await fetch(
        `https://intervals.icu/api/v1/athlete/${encodeURIComponent(athleteId)}`,
        {
          headers: { Authorization: icuAuthHeader(apiKey) },
        },
      );
      if (!checkResp.ok) {
        return json(
          {
            error: `Intervals.icu rejected credentials (HTTP ${checkResp.status}). Check your API key & Athlete ID.`,
          },
          400,
        );
      }
      const athlete = await checkResp.json().catch(() => ({}));
      const resolvedId = String(athlete?.id || athleteId);

      const { error } = await admin.from("intervals_connections").upsert(
        {
          user_id: user.id,
          athlete_id: resolvedId,
          api_key: apiKey,
        },
        { onConflict: "user_id" },
      );
      if (error) throw error;

      return json({
        connected: true,
        athleteId: resolvedId,
        athleteName: athlete?.name || null,
      });
    }

    if (action === "disconnect") {
      await admin.from("intervals_connections").delete().eq("user_id", user.id);
      return json({ connected: false });
    }

    if (action === "activity") {
      const activityId = String(body.activityId || "");
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(activityId))
        return json({ error: "Unknown activity." }, 400);

      const { data: conn, error: connErr } = await admin
        .from("intervals_connections")
        .select("api_key")
        .eq("user_id", user.id)
        .maybeSingle();
      if (connErr) throw connErr;
      if (!conn)
        return json({ error: "Intervals.icu is not connected yet." }, 400);

      const base = `https://intervals.icu/api/v1/activity/${activityId}`;
      const headers = { Authorization: icuAuthHeader(conn.api_key) };
      // Indoor sessions have no map and old watches may have no streams
      const optional = (url: string) =>
        fetch(url, { headers })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);

      const [actResp, streams, map] = await Promise.all([
        fetch(base, { headers }),
        optional(`${base}/streams.json?types=time,heartrate`),
        optional(`${base}/map`),
      ]);
      if (!actResp.ok)
        return json(
          { error: `Intervals.icu activity failed (${actResp.status})` },
          502,
        );

      return json(mapIntervalsDetail(await actResp.json(), streams, map));
    }

    if (action === "sync") {
      const { data: conn, error: connErr } = await admin
        .from("intervals_connections")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (connErr) throw connErr;
      if (!conn)
        return json({ error: "Intervals.icu is not connected yet." }, 400);

      const lookbackDays = Math.min(
        180,
        Math.max(7, Number(body.lookbackDays) || 60),
      );
      const includeStrength = Boolean(body.includeStrength);
      const now = new Date();
      const lookbackStart = new Date(now.getTime() - lookbackDays * 86400000);
      const oldestDate = conn.last_synced_at
        ? new Date(new Date(conn.last_synced_at).getTime() - 7 * 86400000)
        : lookbackStart;
      const oldest = isoDate(oldestDate);
      // UTC "today" is still yesterday during the morning in India
      const newest = isoDate(new Date(now.getTime() + 14 * 3600000));
      const auth = icuAuthHeader(conn.api_key);
      const aid = encodeURIComponent(conn.athlete_id || "0");

      const [actResp, wellResp] = await Promise.all([
        fetch(
          `https://intervals.icu/api/v1/athlete/${aid}/activities?oldest=${oldest}&newest=${newest}`,
          {
            headers: { Authorization: auth },
          },
        ),
        // Past days get filled in late, and these rows are safe to overwrite
        fetch(
          `https://intervals.icu/api/v1/athlete/${aid}/wellness?oldest=${isoDate(lookbackStart)}&newest=${newest}&cols=steps,sleepScore,restingHR,hrv,sleepSecs,ctl,atl`,
          { headers: { Authorization: auth } },
        ),
      ]);

      if (!actResp.ok) {
        return json(
          { error: `Intervals.icu activities failed (${actResp.status})` },
          502,
        );
      }
      if (!wellResp.ok) {
        return json(
          { error: `Intervals.icu wellness failed (${wellResp.status})` },
          502,
        );
      }

      const rawActs = await actResp.json();
      const rawWell = await wellResp.json();

      const actRows = (Array.isArray(rawActs) ? rawActs : [])
        .map((a) => mapIntervalsActivity(a, user.id, { includeStrength }))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));

      const wellRows = (Array.isArray(rawWell) ? rawWell : [])
        .map((w) => mapIntervalsWellness(w, user.id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));

      if (actRows.length > 0) {
        // Existing rows are left alone so edits made in the app survive the 7-day re-sync overlap
        const { error: actErr } = await admin
          .from("activities")
          .upsert(actRows, {
            onConflict: "user_id,source,external_id",
            ignoreDuplicates: true,
          });
        if (actErr) throw actErr;
      }

      if (wellRows.length > 0) {
        const { error: wellErr } = await admin
          .from("watch_telemetry")
          .upsert(wellRows, { onConflict: "user_id,wellness_date" });
        if (wellErr) throw wellErr;
      }

      const nowIso = now.toISOString();
      await admin
        .from("intervals_connections")
        .update({
          last_synced_at: nowIso,
          last_activities_count: actRows.length,
          last_wellness_count: wellRows.length,
        })
        .eq("user_id", user.id);

      return json({
        synced: true,
        activitiesCount: actRows.length,
        wellnessCount: wellRows.length,
        lastSyncedAt: nowIso,
      });
    }

    return json({ error: `Unknown action: ${action}` }, 400);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      500,
    );
  }
});
