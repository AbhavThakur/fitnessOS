/**
 * Supabase Edge Function: delete-account
 *
 * Removes the signed-in person's account and everything stored for it.
 * The account to remove comes from their sign-in token only, never from the request.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { runDelete, UserError } from "./core.ts";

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

  const body = await req.json().catch(() => ({}));
  try {
    return json(
      await runDelete(body || {}, {
        loadFitbitToken: async () => {
          const { data } = await admin
            .from("fitbit_connections")
            .select("refresh_token")
            .eq("user_id", user.id)
            .maybeSingle();
          return data?.refresh_token || null;
        },
        revokeGoogle: (token) =>
          fetch("https://oauth2.googleapis.com/revoke", {
            method: "POST",
            body: new URLSearchParams({ token }),
          }),
        removeUser: async () => {
          const { error } = await admin.auth.admin.deleteUser(user.id);
          if (error) throw error;
        },
      }),
    );
  } catch (err) {
    if (err instanceof UserError) return json({ error: err.message }, 400);
    console.error("delete-account failed:", err);
    return json({ error: "Your account was not deleted. Try again." }, 500);
  }
});
