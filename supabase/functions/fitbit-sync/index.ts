/**
 * Supabase Edge Function: fitbit-sync
 *
 * Reads workouts, steps, sleep and heart rate of a Fitbit or Pixel Watch through the
 * Google Health API. Needs the secrets GOOGLE_HEALTH_CLIENT_ID and
 * GOOGLE_HEALTH_CLIENT_SECRET; without them the app shows Fitbit as not possible yet.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { runAction, UserError } from "./core.ts";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer "))
    return json({ error: "Missing Authorization header" }, 401);

  const userClient = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_ANON_KEY") || "",
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(
    supabaseUrl,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
  );
  const must = async (
    query: PromiseLike<{ data: unknown; error: unknown }>,
  ) => {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  };
  const table = () => admin.from("fitbit_connections");
  const store = {
    load: () => must(table().select("*").eq("user_id", user.id).maybeSingle()),
    save: (patch: Record<string, unknown>) =>
      must(
        table().upsert(
          { user_id: user.id, ...patch },
          { onConflict: "user_id" },
        ),
      ),
    clear: () => must(table().delete().eq("user_id", user.id)),
    // Existing rows are left alone so edits made in the app survive the next sync
    saveActivities: (rows: unknown[]) =>
      must(
        admin.from("activities").upsert(rows, {
          onConflict: "user_id,source,external_id",
          ignoreDuplicates: true,
        }),
      ),
    saveDays: (rows: unknown[]) =>
      must(
        admin
          .from("watch_telemetry")
          .upsert(rows, { onConflict: "user_id,wellness_date" }),
      ),
  };

  const body = await req.json().catch(() => ({}));
  try {
    return json(
      await runAction(String(body.action || "status"), body, {
        clientId: Deno.env.get("GOOGLE_HEALTH_CLIENT_ID") || "",
        clientSecret: Deno.env.get("GOOGLE_HEALTH_CLIENT_SECRET") || "",
        userId: user.id,
        now: Date.now(),
        fetch,
        store,
      }),
    );
  } catch (err) {
    if (err instanceof UserError) return json({ error: err.message }, 400);
    console.error("fitbit-sync failed:", err);
    return json({ error: "Something went wrong. Try again later." }, 500);
  }
});
