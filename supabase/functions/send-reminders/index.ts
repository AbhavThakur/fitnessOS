/**
 * Supabase Edge Function: send-reminders
 *
 * "run" is called every 15 minutes by the database scheduler with the header x-cron-secret.
 * "key" and "test" are called by a signed-in person from Settings.
 * Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import {
  isPushEndpoint,
  runDue,
  testMessage,
  type Message,
  type Subscription,
} from "./core.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

const publicKey = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const privateKey = Deno.env.get("VAPID_PRIVATE_KEY") || "";

function isSame(a: string, b: string) {
  if (!b || a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++)
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

async function send(sub: Subscription, message: Message) {
  const request = webpush.generateRequestDetails(
    {
      endpoint: sub.endpoint,
      keys: { p256dh: sub.p256dh, auth: sub.auth },
    },
    JSON.stringify(message),
    {
      TTL: 3 * 3600,
      vapidDetails: {
        subject: "https://fitness-level.vercel.app",
        publicKey,
        privateKey,
      },
    },
  );
  const headers = { ...request.headers } as Record<string, string>;
  delete headers["Content-Length"];
  const resp = await fetch(request.endpoint, {
    method: "POST",
    headers,
    body: request.body,
    redirect: "error",
  });
  return resp.status;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const admin = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
  );
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || "");

  const must = async (
    query: PromiseLike<{ data: unknown; error: unknown }>,
  ) => {
    const { data, error } = await query;
    if (error) throw error;
    return data as any;
  };

  try {
    if (action === "run") {
      const secret = req.headers.get("x-cron-secret") || "";
      if (!isSame(secret, Deno.env.get("CRON_SECRET") || ""))
        return json({ error: "Unauthorized" }, 401);
      const since = new Date(Date.now() - 90 * 86400000).toISOString();
      return json(
        await runDue({
          now: Date.now(),
          subscriptions: () =>
            must(admin.from("push_subscriptions").select("*")),
          history: async (userId) => {
            const [profile, goals, activities, sessions, telemetry] =
              await Promise.all([
                must(
                  admin
                    .from("user_profiles")
                    .select("preferred_gym_days, week_starts_on")
                    .eq("user_id", userId)
                    .maybeSingle(),
                ),
                must(
                  admin
                    .from("goals")
                    .select("target_value")
                    .eq("user_id", userId)
                    .eq("status", "active")
                    .eq("activity_type", "gym")
                    .limit(1),
                ),
                must(
                  admin
                    .from("activities")
                    .select(
                      "activity_type, started_at, duration_sec, avg_hr, peak_hr, effort, metadata",
                    )
                    .eq("user_id", userId)
                    .gte("started_at", since),
                ),
                must(
                  admin
                    .from("workout_sessions")
                    .select("started_at, duration_sec")
                    .eq("user_id", userId)
                    .gte("started_at", since),
                ),
                must(
                  admin
                    .from("watch_telemetry")
                    .select("wellness_date, sleep_total_min")
                    .eq("user_id", userId)
                    .order("wellness_date", { ascending: false })
                    .limit(3),
                ),
              ]);
            return {
              activities: activities.filter((a: any) => !a.metadata?.hidden),
              workoutSessions: sessions,
              telemetry,
              gymTarget: Number(
                goals[0]?.target_value || profile?.preferred_gym_days || 3,
              ),
              weekStartsOn: profile?.week_starts_on || "monday",
            };
          },
          claim: async (sub, date) => {
            const rows = await must(
              admin
                .from("push_subscriptions")
                .update({ last_sent_on: date })
                .eq("endpoint", sub.endpoint)
                .or(`last_sent_on.is.null,last_sent_on.neq.${date}`)
                .select("endpoint"),
            );
            return rows.length > 0;
          },
          send,
          remove: (endpoint) =>
            must(
              admin
                .from("push_subscriptions")
                .delete()
                .eq("endpoint", endpoint),
            ),
        }),
      );
    }

    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY") || "",
      { global: { headers: { Authorization: authHeader } } },
    );
    const {
      data: { user },
    } = await userClient.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    if (action === "key")
      return json({ publicKey: publicKey && privateKey ? publicKey : null });
    if (action === "test") {
      const sub = await must(
        admin
          .from("push_subscriptions")
          .select("*")
          .eq("user_id", user.id)
          .eq("endpoint", String(body.endpoint || ""))
          .maybeSingle(),
      );
      if (!sub || !isPushEndpoint(sub.endpoint))
        return json({ error: "Turn reminders on first." }, 400);
      const status = await send(sub, testMessage(sub.tone));
      if (status >= 300)
        return json(
          { error: "Your phone did not accept it. Turn reminders off and on." },
          502,
        );
      return json({ sent: true });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (err) {
    console.error("send-reminders failed:", err);
    return json({ error: "Something went wrong. Try again later." }, 500);
  }
});
