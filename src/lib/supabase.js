/**
 * fitnessOS V2 — Supabase Auth + Owner-Scoped Data Layer
 *
 * Every table in V2 has Row Level Security (RLS) enabled and scoped to auth.uid().
 * No fake fallback numbers, no silent write swallowing, no client-side PIN theater.
 */

import { createClient } from "@supabase/supabase-js";
import { DEFAULT_EXERCISES, starterRoutines } from "../data/defaults.js";
import { BACKUP_TABLES, planRestore } from "./backup.js";

const CONFIG_STORAGE_KEY = "fitnessos_supabase_config";
const DRAFT_STORAGE_KEY = "fitnessos_active_workout_draft";

let cachedClient = null;
let cachedKey = "";

export function getSupabaseConfig() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || "";
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

  if (envUrl && envKey) {
    return { url: envUrl.trim(), anonKey: envKey.trim(), source: "env" };
  }

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.url && parsed?.anonKey) {
        return {
          url: parsed.url.trim(),
          anonKey: parsed.anonKey.trim(),
          source: "local",
        };
      }
    }
  } catch {
    // ignore malformed storage
  }

  return { url: "", anonKey: "", source: "none" };
}

export function saveSupabaseConfig(url, anonKey) {
  localStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }),
  );
  cachedClient = null;
  cachedKey = "";
}

export function clearSupabaseConfig() {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
  cachedClient = null;
  cachedKey = "";
}

export function getSupabase() {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const key = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKey === key) return cachedClient;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = key;
  return cachedClient;
}

/**
 * Actually pings the database — never assumes connected from env var presence alone.
 */
export async function checkConnectionHealth() {
  const supabase = getSupabase();
  if (!supabase)
    return {
      ok: false,
      reason: "not_configured",
      message: "Supabase credentials not configured.",
    };
  try {
    const { error } = await supabase
      .from("user_profiles")
      .select("user_id")
      .limit(1);
    if (error) {
      if (
        error.code === "42P01" ||
        /relation .* does not exist/i.test(error.message || "")
      ) {
        return {
          ok: false,
          reason: "schema_missing",
          message:
            "V2 database tables are not created yet. Run 001_clean_v2_schema.sql in Supabase SQL Editor.",
        };
      }
      // 42501 means table exists and RLS is actively blocking unauthenticated reads (good!)
      if (error.code === "42501") {
        return { ok: true, checkedAt: Date.now(), rlsActive: true };
      }
      return { ok: false, reason: "query_error", message: error.message };
    }
    return { ok: true, checkedAt: Date.now() };
  } catch (err) {
    return {
      ok: false,
      reason: "network_error",
      message: err.message || "Network unreachable.",
    };
  }
}

// ---------------------------------------------------------------------------
// Active workout draft persistence (survives lock screen & browser refresh)
// ---------------------------------------------------------------------------

export function saveWorkoutDraft(draft) {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota error
  }
}

export function loadWorkoutDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearWorkoutDraft() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// First sign-in: creates the profile, exercises, workouts and goals
// ---------------------------------------------------------------------------

/** Safe to run again after a failure: what already exists is left alone. */
export async function completeUserOnboarding(user, config) {
  const supabase = getSupabase();
  if (!supabase || !user?.id) throw new Error("Not authenticated");

  const {
    displayName,
    heightCm,
    birthYear,
    sex,
    weightUnit = "kg",
    preferredGymDays = 3,
    walksPerWeek = 0,
    badmintonPerWeek = 0,
    treksPerMonth = 0,
    splitStyle, // 'home' | 'upper_lower' | 'full_body' | 'blank'
    baselineScan = null,
    targetBfPct = null,
  } = config;

  const { error: profErr } = await supabase.from("user_profiles").upsert(
    {
      user_id: user.id,
      display_name: (displayName || "Athlete").trim(),
      height_cm: Number(heightCm) || null,
      birth_year: Number(birthYear) || null,
      sex,
      weight_unit: weightUnit,
      week_starts_on: "monday",
      preferred_gym_days: Number(preferredGymDays) || 3,
    },
    { onConflict: "user_id" },
  );
  if (profErr) throw profErr;

  // Seed exercise library if empty
  const { count: exCount } = await supabase
    .from("exercises")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (!exCount) {
    const { error } = await supabase.from("exercises").upsert(
      DEFAULT_EXERCISES.map((ex) => ({ ...ex, user_id: user.id })),
      { onConflict: "user_id,slug" },
    );
    if (error) throw error;
  }

  // Seed chosen routines
  const chosen = starterRoutines(splitStyle);
  if (chosen.length > 0) {
    const { count: rtCount } = await supabase
      .from("routines")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if (!rtCount) {
      const { error } = await supabase.from("routines").upsert(
        chosen.map((rt) => ({ ...rt, user_id: user.id })),
        { onConflict: "user_id,slug" },
      );
      if (error) throw error;
    }
  }

  // Seed optional baseline body scan (user-entered or chosen preset)
  if (baselineScan?.weight_kg) {
    const { count: scanCount } = await supabase
      .from("body_scans")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if (!scanCount) {
      const { error } = await supabase.from("body_scans").insert({
        ...baselineScan,
        user_id: user.id,
      });
      if (error) throw error;
    }
  }

  // Build customized goals from onboarding choices
  const goalsToInsert = [
    {
      user_id: user.id,
      title: "Strength workouts",
      category: "activity",
      activity_type: "gym",
      metric: "sessions",
      target_value: Math.max(1, Number(preferredGymDays) || 3),
      unit: "sessions",
      period: "weekly",
      direction: "at_least",
      sort_order: 0,
      status: "active",
    },
  ];
  if (Number(walksPerWeek) > 0) {
    goalsToInsert.push({
      user_id: user.id,
      title: "Walks",
      category: "activity",
      activity_type: "walking",
      metric: "sessions",
      target_value: Number(walksPerWeek),
      unit: "walks",
      period: "weekly",
      direction: "at_least",
      sort_order: 1,
      status: "active",
    });
  }
  if (Number(badmintonPerWeek) > 0) {
    goalsToInsert.push({
      user_id: user.id,
      title: "Badminton Sessions",
      category: "activity",
      activity_type: "badminton",
      metric: "sessions",
      target_value: Number(badmintonPerWeek),
      unit: "sessions",
      period: "weekly",
      direction: "at_least",
      sort_order: 1,
      status: "active",
    });
  }
  if (Number(treksPerMonth) > 0) {
    goalsToInsert.push({
      user_id: user.id,
      title: "Monthly Trek",
      category: "activity",
      activity_type: "trekking",
      metric: "sessions",
      target_value: Number(treksPerMonth),
      unit: Number(treksPerMonth) === 1 ? "trek" : "treks",
      period: "monthly",
      direction: "at_least",
      sort_order: 2,
      status: "active",
    });
  }
  if (baselineScan?.body_fat_pct && targetBfPct) {
    goalsToInsert.push({
      user_id: user.id,
      title: "Body Fat % (Recomp)",
      category: "body_comp",
      metric: "body_fat_pct",
      baseline_value: Number(baselineScan.body_fat_pct),
      target_value: Number(targetBfPct),
      unit: "%",
      period: "target_date",
      direction:
        Number(targetBfPct) <= Number(baselineScan.body_fat_pct)
          ? "at_most"
          : "at_least",
      sort_order: 3,
      status: "active",
    });
  }
  if (baselineScan?.skeletal_muscle_kg) {
    goalsToInsert.push({
      user_id: user.id,
      title: "Preserve Skeletal Muscle",
      category: "body_comp",
      metric: "skeletal_muscle_kg",
      baseline_value: Number(baselineScan.skeletal_muscle_kg),
      target_value:
        Math.round((Number(baselineScan.skeletal_muscle_kg) + 0.5) * 10) / 10,
      unit: "kg",
      period: "target_date",
      direction: "at_least",
      sort_order: 4,
      status: "active",
    });
  }
  if (baselineScan?.visceral_fat) {
    goalsToInsert.push({
      user_id: user.id,
      title: "Visceral Fat Index",
      category: "body_comp",
      metric: "visceral_fat",
      baseline_value: Number(baselineScan.visceral_fat),
      target_value: Math.max(4, Number(baselineScan.visceral_fat) - 2),
      unit: "idx",
      period: "target_date",
      direction: "at_most",
      sort_order: 5,
      status: "active",
    });
  }

  const { count: gCount } = await supabase
    .from("goals")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (!gCount && goalsToInsert.length > 0) {
    const { error } = await supabase.from("goals").insert(goalsToInsert);
    if (error) throw error;
  }

  // Set last so a failed seed can be retried from the wizard
  return updateUserProfile(user.id, { onboarding_completed: true });
}

export async function ensureUserSeeded(user) {
  const supabase = getSupabase();
  if (!supabase || !user?.id) throw new Error("Not authenticated");

  const { data: existingProfile, error: profErr } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profErr) throw profErr;
  return existingProfile || null;
}

// ---------------------------------------------------------------------------
// Load all user state in parallel
// ---------------------------------------------------------------------------

// Supabase caps each response at 1000 rows, which would silently drop older history
async function fetchAllRows(
  userId,
  table,
  { orderBy, columns = "*", since = null },
) {
  const supabase = getSupabase();
  const pageSize = 1000;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    let query = supabase.from(table).select(columns).eq("user_id", userId);
    if (since) query = query.gte(orderBy, since);
    const { data, error } = await query
      .order(orderBy, { ascending: false })
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

const TELEMETRY_COLUMNS =
  "id, wellness_date, recorded_at, resting_hr, hrv, sleep_score, sleep_total_min, steps, ctl, atl";
const TELEMETRY_DAYS = 125;

/** What a watch sync can change. `recentOnly` skips activities older than its 60-day reach. */
export async function fetchWatchData(userId, { recentOnly = false } = {}) {
  const since = new Date(Date.now() - 60 * 86400000).toISOString();
  const [activities, telemetry] = await Promise.all([
    fetchAllRows(userId, "activities", {
      orderBy: "started_at",
      since: recentOnly ? since : null,
    }),
    fetchAllRows(userId, "watch_telemetry", {
      orderBy: "recorded_at",
      columns: TELEMETRY_COLUMNS,
      since: new Date(Date.now() - TELEMETRY_DAYS * 86400000).toISOString(),
    }),
  ]);
  return {
    since,
    activities: activities.filter((a) => !a.metadata?.hidden),
    telemetry,
  };
}

export async function fetchAllUserData(userId) {
  const supabase = getSupabase();
  if (!supabase || !userId) throw new Error("Not authenticated");

  const [
    profileRes,
    exercisesRes,
    routinesRes,
    goalsRes,
    workoutSessions,
    workoutSets,
    bodyScans,
    watchData,
  ] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("exercises")
      .select("*")
      .eq("user_id", userId)
      .order("category")
      .order("name"),
    supabase
      .from("routines")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order")
      .order("created_at"),
    fetchAllRows(userId, "workout_sessions", { orderBy: "started_at" }),
    fetchAllRows(userId, "workout_sets", { orderBy: "completed_at" }),
    fetchAllRows(userId, "body_scans", { orderBy: "measured_at" }),
    fetchWatchData(userId),
  ]);

  const failed = [profileRes, exercisesRes, routinesRes, goalsRes].find(
    (r) => r.error,
  );

  if (failed) throw failed.error;

  return {
    profile: profileRes.data || null,
    exercises: exercisesRes.data || [],
    routines: routinesRes.data || [],
    goals: goalsRes.data || [],
    workoutSessions,
    workoutSets,
    bodyScans,
    activities: watchData.activities,
    telemetry: watchData.telemetry,
  };
}

// ---------------------------------------------------------------------------
// Backup & restore
// ---------------------------------------------------------------------------

export async function fetchBackup(userId) {
  const profile = await ensureUserSeeded({ id: userId });
  const orderBy = {
    workout_sets: "completed_at",
    watch_telemetry: "recorded_at",
  };
  const tables = await Promise.all(
    BACKUP_TABLES.map(async ({ key, table }) => [
      key,
      await fetchAllRows(userId, table, {
        orderBy: orderBy[table] || "created_at",
      }),
    ]),
  );
  return {
    exportedAt: new Date().toISOString(),
    profile,
    ...Object.fromEntries(tables),
  };
}

/** Adds what is missing and never changes rows that already exist. Returns how many were added. */
export async function restoreBackup(userId, backup) {
  const supabase = getSupabase();
  let added = 0;

  for (const entry of BACKUP_TABLES) {
    let batches = planRestore(backup, entry, userId);
    if (entry.key === "workoutSessions" && batches.length > 0) {
      // A split that already existed kept its own id, so the old link has no target
      const { data: routines, error } = await supabase
        .from("routines")
        .select("id")
        .eq("user_id", userId);
      if (error) throw error;
      const known = new Set(routines.map((r) => r.id));
      batches = batches.map((b) => ({
        ...b,
        rows: b.rows.map((r) =>
          known.has(r.routine_id) ? r : { ...r, routine_id: null },
        ),
      }));
    }
    for (const { conflict, rows } of batches) {
      for (let i = 0; i < rows.length; i += 500) {
        const { data, error } = await supabase
          .from(entry.table)
          .upsert(rows.slice(i, i + 500), {
            onConflict: conflict,
            ignoreDuplicates: true,
          })
          .select("id");
        if (error) throw error;
        added += data.length;
      }
    }
  }

  const current = await ensureUserSeeded({ id: userId });
  await updateUserProfile(userId, {
    daily_habits: {
      ...backup.profile?.daily_habits,
      ...current?.daily_habits,
    },
    custom_activity_types: current?.custom_activity_types?.length
      ? current.custom_activity_types
      : backup.profile?.custom_activity_types || [],
  });
  return added;
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function saveAvatar(avatar) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.auth.updateUser({ data: { avatar } });
  if (error) throw error;
}

export async function updateUserProfile(userId, patch) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("user_profiles")
    .update(patch)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Re-reads first and changes only what was tapped, so another device's ticks stay. */
export async function saveHabitDay(userId, dateKey, changes) {
  const latest = await ensureUserSeeded({ id: userId });
  const habits = latest?.daily_habits;
  return updateUserProfile(userId, {
    daily_habits: {
      ...habits,
      [dateKey]: { ...habits?.[dateKey], ...changes },
    },
  });
}

// ---------------------------------------------------------------------------
// Exercises
// ---------------------------------------------------------------------------

export async function createExercise(userId, exercise) {
  const supabase = getSupabase();
  const slug =
    exercise.slug ||
    `${exercise.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")}_${Date.now().toString(36)}`;
  const { data, error } = await supabase
    .from("exercises")
    .insert({
      user_id: userId,
      slug,
      name: exercise.name.trim(),
      category: exercise.category || "General",
      equipment: exercise.equipment || "Barbell",
      tracking_mode: exercise.tracking_mode || "weight_reps",
      default_sets: Number(exercise.default_sets) || 3,
      default_reps: Number(exercise.default_reps) || 10,
      default_rest_sec: Number(exercise.default_rest_sec) || 90,
      notes: exercise.notes || "",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Routines
// ---------------------------------------------------------------------------

export async function createRoutine(userId, routine) {
  const supabase = getSupabase();
  const slug = routine.slug || `split_${Date.now().toString(36)}`;
  const { data, error } = await supabase
    .from("routines")
    .insert({
      user_id: userId,
      slug,
      title: routine.title.trim(),
      subtitle: routine.subtitle || "",
      schedule_tag: routine.schedule_tag || "",
      sort_order: routine.sort_order ?? 99,
      exercises: routine.exercises || [],
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateRoutine(userId, routineId, patch) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("routines")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", routineId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRoutine(userId, routineId) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("routines")
    .delete()
    .eq("user_id", userId)
    .eq("id", routineId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Strength Workout Sessions + Sets
// ---------------------------------------------------------------------------

export async function saveWorkoutSession(
  userId,
  sessionPayload,
  setsPayload = [],
) {
  const supabase = getSupabase();
  // The id comes from the draft, so retrying after a lost connection cannot save it twice
  const { data: session, error: sErr } = await supabase
    .from("workout_sessions")
    .upsert({
      id: sessionPayload.id || crypto.randomUUID(),
      user_id: userId,
      routine_id: sessionPayload.routine_id || null,
      title: sessionPayload.title || "Workout",
      started_at: sessionPayload.started_at || new Date().toISOString(),
      ended_at: sessionPayload.ended_at || new Date().toISOString(),
      duration_sec: Math.max(
        0,
        Math.round(Number(sessionPayload.duration_sec) || 0),
      ),
      total_sets: Math.max(0, Number(sessionPayload.total_sets) || 0),
      working_sets: Math.max(0, Number(sessionPayload.working_sets) || 0),
      total_volume_kg: Math.max(0, Number(sessionPayload.total_volume_kg) || 0),
      avg_hr: sessionPayload.avg_hr ? Number(sessionPayload.avg_hr) : null,
      peak_hr: sessionPayload.peak_hr ? Number(sessionPayload.peak_hr) : null,
      calories: sessionPayload.calories
        ? Number(sessionPayload.calories)
        : null,
      rpe: sessionPayload.rpe ? Number(sessionPayload.rpe) : null,
      notes: sessionPayload.notes || "",
      source: sessionPayload.source || "manual",
    })
    .select("*")
    .single();
  if (sErr) throw sErr;

  const { error: clearErr } = await supabase
    .from("workout_sets")
    .delete()
    .eq("session_id", session.id)
    .eq("user_id", userId);
  if (clearErr) throw clearErr;

  let savedSets = [];
  if (setsPayload.length > 0) {
    const rows = setsPayload.map((s) => ({
      user_id: userId,
      session_id: session.id,
      exercise_slug: s.exercise_slug,
      exercise_name: s.exercise_name,
      category: s.category || "General",
      set_number: Number(s.set_number) || 1,
      weight_kg: Math.max(0, Number(s.weight_kg) || 0),
      reps: Math.max(0, Math.round(Number(s.reps) || 0)),
      duration_sec:
        s.duration_sec != null
          ? Math.max(0, Math.round(Number(s.duration_sec)))
          : null,
      is_warmup: Boolean(s.is_warmup),
      rpe: s.rpe ? Number(s.rpe) : null,
      completed_at:
        s.completed_at || session.ended_at || new Date().toISOString(),
    }));
    const { data: insertedSets, error: setsErr } = await supabase
      .from("workout_sets")
      .insert(rows)
      .select("*");
    if (setsErr) {
      // Best-effort rollback of orphan session header
      await supabase
        .from("workout_sessions")
        .delete()
        .eq("id", session.id)
        .eq("user_id", userId);
      throw setsErr;
    }
    savedSets = insertedSets || [];
  }

  return { session, sets: savedSets };
}

export async function updateWorkoutSession(userId, sessionId, patch) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("workout_sessions")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", sessionId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteWorkoutSession(userId, sessionId) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("user_id", userId)
    .eq("id", sessionId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Unified Activities (Badminton, Trekking, Running, Custom)
// ---------------------------------------------------------------------------

export async function createActivity(userId, activity) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("activities")
    .insert({
      user_id: userId,
      activity_type: String(activity.activity_type || "other").toLowerCase(),
      title: activity.title.trim(),
      started_at: activity.started_at || new Date().toISOString(),
      duration_sec: Math.max(0, Math.round(Number(activity.duration_sec) || 0)),
      distance_km:
        activity.distance_km != null && activity.distance_km !== ""
          ? Number(activity.distance_km)
          : null,
      elevation_gain_m:
        activity.elevation_gain_m != null && activity.elevation_gain_m !== ""
          ? Math.round(Number(activity.elevation_gain_m))
          : null,
      calories:
        activity.calories != null && activity.calories !== ""
          ? Math.round(Number(activity.calories))
          : null,
      avg_hr:
        activity.avg_hr != null && activity.avg_hr !== ""
          ? Math.round(Number(activity.avg_hr))
          : null,
      peak_hr:
        activity.peak_hr != null && activity.peak_hr !== ""
          ? Math.round(Number(activity.peak_hr))
          : null,
      effort: activity.effort ? Number(activity.effort) : null,
      notes: activity.notes || "",
      metadata: activity.metadata || {},
      route_points: activity.route_points || null,
      source: activity.source || "manual",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateActivity(userId, activityId, patch) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("activities")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", activityId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteActivity(userId, activityId) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("user_id", userId)
    .eq("id", activityId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Body Scans & Quick Weigh-ins
// ---------------------------------------------------------------------------

export async function createBodyScan(userId, scan) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("body_scans")
    .insert({
      user_id: userId,
      measured_at: scan.measured_at || new Date().toISOString(),
      scan_type: scan.scan_type || "weigh_in",
      weight_kg: Number(scan.weight_kg),
      fat_free_mass_kg:
        scan.fat_free_mass_kg != null && scan.fat_free_mass_kg !== ""
          ? Number(scan.fat_free_mass_kg)
          : null,
      skeletal_muscle_kg:
        scan.skeletal_muscle_kg != null && scan.skeletal_muscle_kg !== ""
          ? Number(scan.skeletal_muscle_kg)
          : null,
      body_fat_kg:
        scan.body_fat_kg != null && scan.body_fat_kg !== ""
          ? Number(scan.body_fat_kg)
          : null,
      body_fat_pct:
        scan.body_fat_pct != null && scan.body_fat_pct !== ""
          ? Number(scan.body_fat_pct)
          : null,
      visceral_fat:
        scan.visceral_fat != null && scan.visceral_fat !== ""
          ? Math.round(Number(scan.visceral_fat))
          : null,
      subcutaneous_fat_pct:
        scan.subcutaneous_fat_pct != null && scan.subcutaneous_fat_pct !== ""
          ? Number(scan.subcutaneous_fat_pct)
          : null,
      whr: scan.whr != null && scan.whr !== "" ? Number(scan.whr) : null,
      bmi: scan.bmi != null && scan.bmi !== "" ? Number(scan.bmi) : null,
      bmr_kcal:
        scan.bmr_kcal != null && scan.bmr_kcal !== ""
          ? Math.round(Number(scan.bmr_kcal))
          : null,
      health_score:
        scan.health_score != null && scan.health_score !== ""
          ? Math.round(Number(scan.health_score))
          : null,
      body_age:
        scan.body_age != null && scan.body_age !== ""
          ? Math.round(Number(scan.body_age))
          : null,
      moisture_kg:
        scan.moisture_kg != null && scan.moisture_kg !== ""
          ? Number(scan.moisture_kg)
          : null,
      protein_kg:
        scan.protein_kg != null && scan.protein_kg !== ""
          ? Number(scan.protein_kg)
          : null,
      inorganic_salt_kg:
        scan.inorganic_salt_kg != null && scan.inorganic_salt_kg !== ""
          ? Number(scan.inorganic_salt_kg)
          : null,
      segmental: scan.segmental || null,
      notes: scan.notes || "",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteBodyScan(userId, scanId) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("body_scans")
    .delete()
    .eq("user_id", userId)
    .eq("id", scanId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Custom Goals
// ---------------------------------------------------------------------------

export async function createGoal(userId, goal) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("goals")
    .insert({
      user_id: userId,
      title: goal.title.trim(),
      category: goal.category || "activity",
      activity_type: goal.activity_type || null,
      metric: goal.metric || "sessions",
      target_value: Number(goal.target_value),
      baseline_value:
        goal.baseline_value != null && goal.baseline_value !== ""
          ? Number(goal.baseline_value)
          : null,
      unit: goal.unit || "sessions",
      period: goal.period || "weekly",
      direction: goal.direction || "at_least",
      target_date: goal.target_date || null,
      status: goal.status || "active",
      sort_order: goal.sort_order ?? 99,
      notes: goal.notes || "",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateGoal(userId, goalId, patch) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("goals")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", goalId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteGoal(userId, goalId) {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("goals")
    .delete()
    .eq("user_id", userId)
    .eq("id", goalId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Edge Function Helpers: Free Intervals.icu Sync & Headless Watch Telemetry
// ---------------------------------------------------------------------------

export function getEdgeFunctionUrl(functionName) {
  const cfg = getSupabaseConfig();
  if (!cfg.url) return "";
  return `${cfg.url.replace(/\/$/, "")}/functions/v1/${functionName}`;
}

async function invokeAuthedFunction(functionName, body) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke(functionName, {
    body,
  });
  if (error) {
    // supabase-js hides the function's own error body behind a generic non-2xx message
    let detail = null;
    if (error.context instanceof Response) {
      detail = await error.context.json().catch(() => null);
    }
    throw new Error(
      detail?.error ||
        detail?.message ||
        error.message ||
        `Edge Function "${functionName}" unavailable.`,
    );
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export const deleteAccount = () =>
  invokeAuthedFunction("delete-account", { confirm: "DELETE" });

export const reminderAction = (action, extra = {}) =>
  invokeAuthedFunction("send-reminders", { action, ...extra });

const reminders = () => getSupabase().from("push_subscriptions");
const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export const loadReminder = async (endpoint) =>
  check(
    await reminders()
      .select("remind_hour, tone")
      .eq("endpoint", endpoint)
      .maybeSingle(),
  );
export const saveReminder = async (row) => check(await reminders().insert(row));
export const updateReminder = async (endpoint, patch) =>
  check(await reminders().update(patch).eq("endpoint", endpoint));
export const deleteReminder = async (endpoint) =>
  check(await reminders().delete().eq("endpoint", endpoint));

export function intervalsStatus() {
  return invokeAuthedFunction("intervals-sync", { action: "status" });
}

export function intervalsConnect(apiKey, athleteId = "0") {
  return invokeAuthedFunction("intervals-sync", {
    action: "connect",
    apiKey,
    athleteId,
  });
}

export function intervalsRunSync({
  includeStrength = true,
  lookbackDays = 60,
} = {}) {
  return invokeAuthedFunction("intervals-sync", {
    action: "sync",
    includeStrength,
    lookbackDays,
  });
}

export function intervalsActivityDetail(activityId) {
  return invokeAuthedFunction("intervals-sync", {
    action: "activity",
    activityId,
  });
}

export function intervalsDisconnect() {
  return invokeAuthedFunction("intervals-sync", { action: "disconnect" });
}

export const fitbitAction = (action, extra = {}) =>
  invokeAuthedFunction("fitbit-sync", { action, ...extra });

/** Which service brings in the watch data: "intervals", "fitbit" or none. */
export async function watchStatus() {
  const intervals = await intervalsStatus();
  if (intervals.connected) return { ...intervals, service: "intervals" };
  // The Fitbit function may not be on the server yet, and the app works without it
  const fitbit = await fitbitAction("status").catch(() => ({}));
  return {
    connected: Boolean(fitbit.connected),
    lastSyncedAt: fitbit.lastSyncedAt || null,
    service: fitbit.connected ? "fitbit" : null,
    isFitbitReady: Boolean(fitbit.available),
  };
}

export const watchSync = (service) =>
  service === "fitbit" ? fitbitAction("sync") : intervalsRunSync();

export function coachStatus() {
  return invokeAuthedFunction("coach", { action: "status" });
}

export function askCoach({ question, facts, history }) {
  return invokeAuthedFunction("coach", { question, facts, history });
}

export function listWatchTokens() {
  return invokeAuthedFunction("watch-telemetry-ingest", { action: "list" });
}

export function createWatchToken(label = "Amazfit T-Rex 3") {
  return invokeAuthedFunction("watch-telemetry-ingest", {
    action: "create",
    label,
  });
}

export function revokeWatchToken(tokenId) {
  return invokeAuthedFunction("watch-telemetry-ingest", {
    action: "revoke",
    tokenId,
  });
}
