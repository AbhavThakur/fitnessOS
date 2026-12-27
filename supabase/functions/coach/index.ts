/**
 * Supabase Edge Function: coach
 *
 * Sends one question and the person's numbers to Gemini. Off until these secrets exist:
 *   GEMINI_API_KEY      key from Google AI Studio, with billing on so Google does not use the text
 *   COACH_OWNER_EMAIL   the only account allowed to spend that key
 *   GEMINI_MODEL        optional
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { CORS_HEADERS } from "../_shared/intervals.ts";
import { buildCoachRequest, readCoachAnswer } from "../_shared/coach.ts";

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

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL") || "",
    Deno.env.get("SUPABASE_ANON_KEY") || "",
    {
      global: {
        headers: { Authorization: req.headers.get("Authorization") || "" },
      },
    },
  );
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Unauthorized" }, 401);

  const apiKey = Deno.env.get("GEMINI_API_KEY") || "";
  const owner = (Deno.env.get("COACH_OWNER_EMAIL") || "").trim().toLowerCase();
  const allowed =
    Boolean(apiKey && owner) && user.email?.toLowerCase() === owner;

  const body = await req.json().catch(() => ({}));
  if (body.action === "status") return json({ ready: allowed });
  if (!allowed) return json({ error: "The AI coach is not switched on." }, 403);

  let request;
  try {
    request = buildCoachRequest(body);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : "Bad request" },
      400,
    );
  }

  try {
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(45000),
      },
    );
    if (resp.status === 429)
      return json({ error: "The coach is busy. Try again in a minute." }, 429);
    if (!resp.ok) {
      console.error("Gemini failed", resp.status);
      return json({ error: `The AI service failed (${resp.status}).` }, 502);
    }
    return json({ answer: readCoachAnswer(await resp.json()) });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : "Unexpected error" },
      502,
    );
  }
});
