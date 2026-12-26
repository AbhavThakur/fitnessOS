import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Dumbbell,
  TrendingUp,
  Target,
  Zap,
  RefreshCw,
} from "lucide-react";
import {
  getSupabase,
  checkConnectionHealth,
  ensureUserSeeded,
  completeUserOnboarding,
  fetchAllUserData,
  updateUserProfile,
  createExercise,
  createRoutine,
  updateRoutine,
  deleteRoutine,
  saveWorkoutSession,
  deleteWorkoutSession,
  createActivity,
  updateActivity,
  deleteActivity,
  createBodyScan,
  deleteBodyScan,
  createGoal,
  updateGoal,
  deleteGoal,
  saveWorkoutDraft,
  loadWorkoutDraft,
  clearWorkoutDraft,
  intervalsStatus,
  intervalsRunSync,
} from "./lib/supabase";
import {
  getCurrentWeekRange,
  getCurrentMonthRange,
  summarizeWindow,
  computeExerciseRecords,
  computeBodyCompDeltas,
  suggestNextTarget,
  dropLoggedWatchGym,
  getIntervalsId,
} from "./lib/metrics";
import { computeReadinessTheme, computeSignals } from "./lib/coach";
import { AuthScreen } from "./components/AuthScreen";
import { OnboardingWizard } from "./components/OnboardingWizard";
import { TodayView } from "./components/TodayView";
import { TrainView } from "./components/TrainView";
import { ProgressView } from "./components/ProgressView";
import { GoalsView } from "./components/GoalsView";
import { ActivityDetailModal } from "./components/ActivityDetailModal";
import { ActivityLogModal } from "./components/ActivityLogModal";
import { BodyScanModal } from "./components/BodyScanModal";
import { PlateCalcSheet } from "./components/PlateCalcSheet";
import { ToastStack, ConfirmModal } from "./components/Toast";

const NAV_ITEMS = [
  { id: "today", label: "Today", icon: Home },
  { id: "train", label: "Train", icon: Dumbbell },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "goals", label: "Goals", icon: Target },
];

const AUTO_SYNC_MS = 5 * 60000;

const EMPTY_STATE = {
  profile: null,
  exercises: [],
  routines: [],
  workoutSessions: [],
  workoutSets: [],
  activities: [],
  bodyScans: [],
  goals: [],
  telemetry: [],
};

export function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(() => !getSupabase());
  const [health, setHealth] = useState(() =>
    getSupabase()
      ? null
      : { ok: false, reason: "not_configured", message: "Not configured" },
  );
  const [data, setData] = useState(EMPTY_STATE);
  const [loadingData, setLoadingData] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [tab, setTab] = useState("today");
  const [progressTab, setProgressTab] = useState("activities");
  const openTab = (id, progressSection = "activities") => {
    setProgressTab(progressSection);
    setTab(id);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  // Live phone workout draft (persists across lock/refresh)
  const [activeDraft, setActiveDraft] = useState(() => loadWorkoutDraft());

  // Modals & sheets
  const [activityModal, setActivityModal] = useState({
    open: false,
    type: "badminton",
    existing: null,
  });
  const [detailItem, setDetailItem] = useState(null);
  const [scanModal, setScanModal] = useState({
    open: false,
    scanType: "weigh_in",
  });
  const [plateModal, setPlateModal] = useState({ open: false, weight: 60 });
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  const pushToast = useCallback((message, type = "info") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist active workout draft locally whenever it changes
  useEffect(() => {
    if (activeDraft) {
      saveWorkoutDraft(activeDraft);
    } else {
      clearWorkoutDraft();
    }
  }, [activeDraft]);

  // Android Chrome PWA install prompt capture
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice.outcome === "accepted") {
      pushToast("fitnessOS installed on your home screen!", "success");
    }
    setInstallPromptEvent(null);
  };

  // Real DB health check
  const runHealthCheck = useCallback(async () => {
    const res = await checkConnectionHealth();
    setHealth(res);
    return res;
  }, []);

  // Bootstrap Supabase Auth session
  useEffect(() => {
    let active = true;
    const supabase = getSupabase();
    if (!supabase) return undefined;

    checkConnectionHealth().then((res) => {
      if (active) setHealth(res);
    });
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!active) return;
      setSession(s);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!active) return;
      setSession(s);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [runHealthCheck]);

  // Seed & load user data on sign-in
  const refreshData = useCallback(
    async (user) => {
      if (!user?.id) return;
      setLoadingData(true);
      try {
        const existing = await ensureUserSeeded(user);
        if (!existing?.onboarding_completed) {
          setNeedsOnboarding(true);
          setHealth({ ok: true, checkedAt: Date.now() });
          return;
        }
        setNeedsOnboarding(false);
        const loaded = await fetchAllUserData(user.id);
        setData(loaded);
        setHealth({ ok: true, checkedAt: Date.now() });
      } catch (err) {
        const msg = err.message || "Could not load your data.";
        if (err.code === "42P01" || /relation .* does not exist/i.test(msg)) {
          setHealth({
            ok: false,
            reason: "schema_missing",
            message: "Run 001_clean_v2_schema.sql in Supabase SQL Editor.",
          });
        } else {
          setHealth({ ok: false, reason: "query_error", message: msg });
        }
        pushToast(msg, "error");
      } finally {
        setLoadingData(false);
      }
    },
    [pushToast],
  );

  // Keyed on id: supabase-js emits a new user object on every tab focus and token refresh
  const activeUserId = session?.user?.id || null;
  useEffect(() => {
    if (!activeUserId) return undefined;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) refreshData({ id: activeUserId });
    });
    return () => {
      cancelled = true;
    };
  }, [activeUserId, refreshData]);

  const loadedUserId = data.profile?.user_id || null;
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const syncBusyRef = useRef(false);
  const lastCheckRef = useRef(0);

  // Automatic runs stay quiet on failure; the refresh button reports it
  const syncWatch = useCallback(
    async ({ manual = false } = {}) => {
      if (!activeUserId || syncBusyRef.current) return;
      if (!manual && Date.now() - lastCheckRef.current < AUTO_SYNC_MS) return;
      syncBusyRef.current = true;
      lastCheckRef.current = Date.now();
      setSyncing(true);
      try {
        const status = await intervalsStatus();
        let syncedAt = status.lastSyncedAt;
        const age = Date.now() - new Date(syncedAt || 0).getTime();
        const shouldSync = status.connected && (manual || age >= AUTO_SYNC_MS);
        if (shouldSync) syncedAt = (await intervalsRunSync()).lastSyncedAt;
        setLastSyncedAt(status.connected ? syncedAt : null);
        if (shouldSync || manual) await refreshData({ id: activeUserId });
      } catch (err) {
        if (manual) {
          pushToast(`Could not get watch data: ${err.message}`, "error");
          await refreshData({ id: activeUserId });
        } else {
          console.warn("Automatic Intervals.icu sync failed:", err.message);
        }
      } finally {
        syncBusyRef.current = false;
        setSyncing(false);
      }
    },
    [activeUserId, refreshData, pushToast],
  );

  // Pull new watch data when the app opens, when it comes back to the front, and while it stays open
  useEffect(() => {
    if (!loadedUserId) return undefined;
    lastCheckRef.current = 0;
    const check = () => {
      if (document.visibilityState === "visible") syncWatch();
    };
    const first = setTimeout(check, 0);
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [loadedUserId, syncWatch]);

  const syncLabel = syncing
    ? "Syncing…"
    : !health
      ? "Connecting…"
      : !health.ok
        ? "Offline"
        : lastSyncedAt
          ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
          : "Refresh";

  const activities = useMemo(
    () => dropLoggedWatchGym(data.activities, data.workoutSessions),
    [data.activities, data.workoutSessions],
  );
  const latestTelemetry = data.telemetry[0] || null;

  // Derived real date-window metrics
  const weekStartsOn = data.profile?.week_starts_on || "monday";
  const weekSummary = useMemo(() => {
    const { start, end } = getCurrentWeekRange(new Date(), weekStartsOn);
    return summarizeWindow({
      workoutSessions: data.workoutSessions,
      activities,
      start,
      end,
    });
  }, [data.workoutSessions, activities, weekStartsOn]);

  const monthSummary = useMemo(() => {
    const { start, end } = getCurrentMonthRange(new Date());
    return summarizeWindow({
      workoutSessions: data.workoutSessions,
      activities,
      start,
      end,
    });
  }, [data.workoutSessions, activities]);

  const exerciseRecords = useMemo(
    () => computeExerciseRecords(data.workoutSets),
    [data.workoutSets],
  );
  const { latest: latestBodyScan } = useMemo(
    () => computeBodyCompDeltas(data.bodyScans),
    [data.bodyScans],
  );
  const signals = useMemo(
    () =>
      computeSignals({
        telemetry: data.telemetry,
        workoutSessions: data.workoutSessions,
        activities,
      }),
    [data.telemetry, data.workoutSessions, activities],
  );
  const readiness = useMemo(
    () =>
      computeReadinessTheme({
        latestTelemetry,
        recentActivities: activities,
        workoutSessions: data.workoutSessions,
        weekSummary,
        signals,
      }),
    [latestTelemetry, activities, data.workoutSessions, weekSummary, signals],
  );

  const handleCompleteOnboarding = async (config) => {
    try {
      await completeUserOnboarding(session.user, config);
      setNeedsOnboarding(false);
      await refreshData(session.user);
      pushToast("Welcome to fitnessOS!", "success");
    } catch (err) {
      pushToast(`Setup failed: ${err.message}`, "error");
    }
  };

  const handleToggleHabit = async (dateKey, habitKey, nextVal) => {
    const prevHabits = data.profile?.daily_habits || {};
    const dayObj = { ...(prevHabits[dateKey] || {}), [habitKey]: nextVal };
    const nextHabits = { ...prevHabits, [dateKey]: dayObj };
    setData((prev) => ({
      ...prev,
      profile: prev.profile
        ? { ...prev.profile, daily_habits: nextHabits }
        : prev.profile,
    }));
    try {
      await updateUserProfile(session.user.id, { daily_habits: nextHabits });
    } catch (err) {
      setData((prev) => ({
        ...prev,
        profile: prev.profile
          ? { ...prev.profile, daily_habits: prevHabits }
          : prev.profile,
      }));
      pushToast(
        `Could not save habit (run 004_daily_habits.sql): ${err.message}`,
        "error",
      );
    }
  };

  // ── Workout Handlers ───────────────────────────────────────────────────
  const handleStartWorkout = (routine = null) => {
    if (activeDraft) {
      setConfirmState({
        title: "Replace live workout?",
        message: `"${activeDraft.title}" is still in progress. Starting a new one discards its sets.`,
        confirmLabel: "Replace",
        onConfirm: () => {
          setConfirmState(null);
          startWorkout(routine);
        },
      });
      return;
    }
    startWorkout(routine);
  };

  const startWorkout = (routine) => {
    const draftExercises = (routine?.exercises || []).map((ex) => {
      const matching = data.workoutSets.filter(
        (s) => s.exercise_slug === ex.slug && !s.is_warmup,
      );
      const lastSets =
        matching.length > 0
          ? matching.filter((s) => s.session_id === matching[0].session_id)
          : [];
      const hint = suggestNextTarget(lastSets, ex.default_reps || 10);
      const prefillWeight = hint?.weight_kg ?? ex.target_weight ?? 0;
      const prefillReps = hint?.reps ?? ex.default_reps ?? 10;
      const setCount = ex.default_sets || 3;

      return {
        slug: ex.slug,
        name: ex.name,
        category: ex.category || "General",
        tracking_mode: ex.tracking_mode || "weight_reps",
        default_sets: setCount,
        default_reps: ex.default_reps || 10,
        default_rest_sec: ex.default_rest_sec || 90,
        sets: Array.from({ length: setCount }, () => ({
          weight_kg: prefillWeight,
          reps: prefillReps,
          is_warmup: false,
          completed: false,
        })),
      };
    });

    setActiveDraft({
      routine_id: routine?.id || null,
      title: routine?.title || "Freestyle Workout",
      started_at: new Date().toISOString(),
      exercises: draftExercises,
      notes: "",
      rest_end_ms: null,
    });
    setTab("train");
  };

  const handleFinishDraft = async (sessionPayload, flatSets) => {
    if (flatSets.length === 0) {
      pushToast("Mark at least one set done before finishing.", "error");
      return;
    }
    try {
      const { session: saved, sets } = await saveWorkoutSession(
        session.user.id,
        sessionPayload,
        flatSets,
      );
      setData((prev) => ({
        ...prev,
        workoutSessions: [saved, ...prev.workoutSessions],
        workoutSets: [...sets, ...prev.workoutSets],
      }));
      setActiveDraft(null);
      pushToast(
        `Saved "${saved.title}" (${saved.working_sets} sets)!`,
        "success",
      );
      setTab("today");
    } catch (err) {
      pushToast(`Could not save workout: ${err.message}`, "error");
    }
  };

  const handleDiscardDraft = () => {
    setConfirmState({
      title: "Discard workout?",
      message: "All uncompleted sets in this live session will be removed.",
      confirmLabel: "Discard",
      onConfirm: () => {
        setActiveDraft(null);
        setConfirmState(null);
        pushToast("Draft discarded.", "info");
      },
    });
  };

  const handleDeleteSession = (w) => {
    setConfirmState({
      title: `Delete "${w.title}"?`,
      message:
        "This permanently deletes the workout and its sets from Supabase.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmState(null);
        const prevSessions = data.workoutSessions;
        const prevSets = data.workoutSets;
        setData((prev) => ({
          ...prev,
          workoutSessions: prev.workoutSessions.filter((s) => s.id !== w.id),
          workoutSets: prev.workoutSets.filter((s) => s.session_id !== w.id),
        }));
        try {
          await deleteWorkoutSession(session.user.id, w.id);
          pushToast("Workout deleted.", "success");
        } catch (err) {
          setData((prev) => ({
            ...prev,
            workoutSessions: prevSessions,
            workoutSets: prevSets,
          }));
          pushToast(`Delete failed: ${err.message}`, "error");
        }
      },
    });
  };

  // ── Routine & Exercise Handlers ────────────────────────────────────────
  const handleCreateRoutine = async (payload) => {
    try {
      const created = await createRoutine(session.user.id, payload);
      setData((prev) => ({ ...prev, routines: [...prev.routines, created] }));
      pushToast("Split created.", "success");
      return created;
    } catch (err) {
      pushToast(err.message, "error");
      return null;
    }
  };

  const handleUpdateRoutine = async (routineId, patch) => {
    const prevList = data.routines;
    setData((prev) => ({
      ...prev,
      routines: prev.routines.map((r) =>
        r.id === routineId ? { ...r, ...patch } : r,
      ),
    }));
    try {
      const updated = await updateRoutine(session.user.id, routineId, patch);
      setData((prev) => ({
        ...prev,
        routines: prev.routines.map((r) => (r.id === routineId ? updated : r)),
      }));
    } catch (err) {
      setData((prev) => ({ ...prev, routines: prevList }));
      pushToast(`Save failed: ${err.message}`, "error");
    }
  };

  const handleDeleteRoutine = (rt) => {
    setConfirmState({
      title: `Delete "${rt.title}"?`,
      message: "Past workouts logged with this split stay intact.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmState(null);
        const prevList = data.routines;
        setData((prev) => ({
          ...prev,
          routines: prev.routines.filter((r) => r.id !== rt.id),
        }));
        try {
          await deleteRoutine(session.user.id, rt.id);
          pushToast("Split deleted.", "success");
        } catch (err) {
          setData((prev) => ({ ...prev, routines: prevList }));
          pushToast(err.message, "error");
        }
      },
    });
  };

  const handleCreateExercise = async (payload) => {
    try {
      const created = await createExercise(session.user.id, payload);
      setData((prev) => ({ ...prev, exercises: [...prev.exercises, created] }));
      pushToast(`Added "${created.name}".`, "success");
      return created;
    } catch (err) {
      pushToast(err.message, "error");
      return null;
    }
  };

  // ── Activity Handlers ──────────────────────────────────────────────────
  const handleSaveActivity = async (payload) => {
    try {
      // Save custom activity type definition into profile for reuse
      if (payload.customTypeLabel) {
        const currentCustom = data.profile?.custom_activity_types || [];
        if (!currentCustom.some((c) => c.key === payload.activity_type)) {
          const nextCustom = [
            ...currentCustom,
            {
              key: payload.activity_type,
              label: payload.customTypeLabel,
              emoji: "⚡",
              color: "#a78bfa",
              defaultUnit: "sessions",
              hasDistance: true,
            },
          ];
          const updatedProfile = await updateUserProfile(session.user.id, {
            custom_activity_types: nextCustom,
          });
          setData((prev) => ({ ...prev, profile: updatedProfile }));
        }
      }

      if (payload.id) {
        const updated = await updateActivity(session.user.id, payload.id, {
          activity_type: payload.activity_type,
          title: payload.title,
          started_at: payload.started_at,
          duration_sec: payload.duration_sec,
          distance_km: payload.distance_km,
          elevation_gain_m: payload.elevation_gain_m,
          calories: payload.calories,
          avg_hr: payload.avg_hr,
          peak_hr: payload.peak_hr,
          effort: payload.effort,
          notes: payload.notes,
          metadata: payload.metadata,
          route_points: payload.route_points,
          source: payload.source,
        });
        setData((prev) => ({
          ...prev,
          activities: prev.activities.map((a) =>
            a.id === updated.id ? updated : a,
          ),
        }));
        pushToast("Activity updated.", "success");
      } else {
        const created = await createActivity(session.user.id, payload);
        setData((prev) => ({
          ...prev,
          activities: [created, ...prev.activities].sort(
            (a, b) => new Date(b.started_at) - new Date(a.started_at),
          ),
        }));
        pushToast(`Logged "${created.title}".`, "success");
      }
    } catch (err) {
      pushToast(`Save failed: ${err.message}`, "error");
      throw err;
    }
  };

  const handleDeleteActivity = (a) => {
    setConfirmState({
      title: `Delete "${a.title}"?`,
      message: getIntervalsId(a)
        ? "This removes it from fitnessOS. It stays in Zepp and Intervals.icu."
        : "This removes the entry permanently.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmState(null);
        const prevList = data.activities;
        setData((prev) => ({
          ...prev,
          activities: prev.activities.filter((x) => x.id !== a.id),
        }));
        try {
          if (getIntervalsId(a)) {
            // A deleted row would come back on the next sync, so keep it hidden instead
            await updateActivity(session.user.id, a.id, {
              metadata: { ...a.metadata, hidden: true },
            });
          } else {
            await deleteActivity(session.user.id, a.id);
          }
          pushToast("Activity deleted.", "success");
        } catch (err) {
          setData((prev) => ({ ...prev, activities: prevList }));
          pushToast(err.message, "error");
        }
      },
    });
  };

  // ── Body Scan Handlers ─────────────────────────────────────────────────
  const handleSaveBodyScan = async (payload) => {
    try {
      const created = await createBodyScan(session.user.id, payload);
      setData((prev) => ({
        ...prev,
        bodyScans: [created, ...prev.bodyScans].sort(
          (a, b) => new Date(b.measured_at) - new Date(a.measured_at),
        ),
      }));
      pushToast("Body check-in saved.", "success");
    } catch (err) {
      pushToast(err.message, "error");
      throw err;
    }
  };

  const handleDeleteBodyScan = (s) => {
    setConfirmState({
      title: "Delete this scan?",
      message: `Remove the ${s.weight_kg} kg entry from ${new Date(s.measured_at).toLocaleDateString()}?`,
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmState(null);
        const prevList = data.bodyScans;
        setData((prev) => ({
          ...prev,
          bodyScans: prev.bodyScans.filter((x) => x.id !== s.id),
        }));
        try {
          await deleteBodyScan(session.user.id, s.id);
          pushToast("Scan deleted.", "success");
        } catch (err) {
          setData((prev) => ({ ...prev, bodyScans: prevList }));
          pushToast(err.message, "error");
        }
      },
    });
  };

  // ── Goal Handlers ──────────────────────────────────────────────────────
  const handleCreateGoal = async (payload) => {
    try {
      const created = await createGoal(session.user.id, {
        ...payload,
        sort_order: data.goals.length,
      });
      setData((prev) => ({ ...prev, goals: [...prev.goals, created] }));
      pushToast("Goal created.", "success");
    } catch (err) {
      pushToast(err.message, "error");
    }
  };

  const handleUpdateGoal = async (goalId, patch) => {
    const prevList = data.goals;
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goalId ? { ...g, ...patch } : g)),
    }));
    try {
      const updated = await updateGoal(session.user.id, goalId, patch);
      setData((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === goalId ? updated : g)),
      }));
      pushToast("Goal updated.", "success");
    } catch (err) {
      setData((prev) => ({ ...prev, goals: prevList }));
      pushToast(err.message, "error");
    }
  };

  const handleDeleteGoal = (g) => {
    setConfirmState({
      title: `Delete "${g.title}"?`,
      message: "You can always add it again later.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setConfirmState(null);
        const prevList = data.goals;
        setData((prev) => ({
          ...prev,
          goals: prev.goals.filter((x) => x.id !== g.id),
        }));
        try {
          await deleteGoal(session.user.id, g.id);
          pushToast("Goal deleted.", "success");
        } catch (err) {
          setData((prev) => ({ ...prev, goals: prevList }));
          pushToast(err.message, "error");
        }
      },
    });
  };

  // ── Profile & Export ───────────────────────────────────────────────────
  const handleUpdateProfile = async (patch) => {
    try {
      const updated = await updateUserProfile(session.user.id, patch);
      setData((prev) => ({ ...prev, profile: updated }));
      pushToast("Preferences saved.", "success");
    } catch (err) {
      pushToast(err.message, "error");
    }
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          { exportedAt: new Date().toISOString(), ...data },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fitnessos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Exported JSON backup.", "success");
  };

  const handleSignOut = async () => {
    const supabase = getSupabase();
    await supabase?.auth.signOut();
    setActiveDraft(null);
    setData(EMPTY_STATE);
    setSession(null);
    pushToast("Signed out.", "info");
  };

  // ── Render Gates ───────────────────────────────────────────────────────
  if (!authReady) {
    return (
      <div className="auth-page">
        <div className="small muted">Loading fitnessOS…</div>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <>
        <AuthScreen
          health={health}
          onConfigured={() => runHealthCheck()}
          onSignedIn={(s) => setSession(s)}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (needsOnboarding) {
    return (
      <>
        <OnboardingWizard
          user={session.user}
          onComplete={handleCompleteOnboarding}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="app-shell" data-readiness={readiness.mode}>
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </div>
          <div>
            <div className="brand-name">fitnessOS</div>
            <div className="brand-sub">Hybrid Athlete</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${tab === id ? "active" : ""}`}
              onClick={() => setTab(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === "train" && activeDraft && (
                <span
                  className="badge badge-accent"
                  style={{ marginLeft: "auto" }}
                >
                  Live
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`status-pill ${health ? (health.ok ? "ok" : "err") : ""}`}
            style={{
              width: "100%",
              justifyContent: "space-between",
              cursor: "pointer",
            }}
            onClick={() => syncWatch({ manual: true })}
            disabled={syncing}
            title="Get the latest watch data"
          >
            <span className="row" style={{ gap: 6 }}>
              <span className="dot" />
              {syncLabel}
            </span>
            <RefreshCw size={12} className={syncing ? "spin" : ""} />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-wrap">
        {/* Compact 1-row Mobile Header */}
        <header className="mobile-topbar">
          <div className="row" style={{ gap: 8 }}>
            <div
              className="brand-mark"
              style={{ width: 28, height: 28, borderRadius: 8 }}
            >
              <Zap size={14} fill="currentColor" />
            </div>
            <span className="brand-name" style={{ fontSize: "1rem" }}>
              fitnessOS
            </span>
          </div>
          <button
            type="button"
            className={`status-pill ${health ? (health.ok ? "ok" : "err") : ""}`}
            style={{ minHeight: 32, cursor: "pointer" }}
            onClick={() => syncWatch({ manual: true })}
            disabled={syncing}
            aria-label={`${syncLabel}. Get the latest watch data`}
          >
            <span>{syncLabel}</span>
            <RefreshCw size={13} className={syncing ? "spin" : ""} />
          </button>
        </header>

        <main className="main-content">
          {health && !health.ok && (
            <div className="banner error" style={{ marginBottom: 16 }}>
              <span>
                {health.message || "Database connection unavailable."}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => refreshData(session.user)}
              >
                Retry
              </button>
            </div>
          )}

          {!data.profile && (loadingData || health?.ok !== false) ? (
            <div className="card" style={{ textAlign: "center", padding: 40 }}>
              <div className="small muted">Syncing your account…</div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {tab === "today" && (
                  <TodayView
                    profile={data.profile}
                    routines={data.routines}
                    workoutSessions={data.workoutSessions}
                    workoutSets={data.workoutSets}
                    activities={activities}
                    bodyScans={data.bodyScans}
                    goals={data.goals}
                    telemetry={data.telemetry}
                    signals={signals}
                    weekSummary={weekSummary}
                    monthSummary={monthSummary}
                    exerciseRecords={exerciseRecords}
                    readiness={readiness}
                    hasActiveDraft={Boolean(activeDraft)}
                    onStartWorkout={handleStartWorkout}
                    onResumeWorkout={() => setTab("train")}
                    onToggleHabit={handleToggleHabit}
                    onOpenActivityLog={(type) =>
                      setActivityModal({ open: true, type, existing: null })
                    }
                    onOpenBodyScan={(scanType) =>
                      setScanModal({ open: true, scanType })
                    }
                    onOpenDetail={setDetailItem}
                    onNavigate={openTab}
                    onToast={pushToast}
                  />
                )}

                {tab === "train" && (
                  <TrainView
                    key={activeDraft?.started_at || "idle"}
                    routines={data.routines}
                    exercises={data.exercises}
                    workoutSets={data.workoutSets}
                    exerciseRecords={exerciseRecords}
                    activeDraft={activeDraft}
                    onStartWorkout={handleStartWorkout}
                    onUpdateDraft={setActiveDraft}
                    onFinishDraft={handleFinishDraft}
                    onDiscardDraft={handleDiscardDraft}
                    onCreateRoutine={handleCreateRoutine}
                    onUpdateRoutine={handleUpdateRoutine}
                    onDeleteRoutine={handleDeleteRoutine}
                    onCreateExercise={handleCreateExercise}
                    onOpenPlateCalc={(w) =>
                      setPlateModal({ open: true, weight: w })
                    }
                  />
                )}

                {tab === "progress" && (
                  <ProgressView
                    initialTab={progressTab}
                    profile={data.profile}
                    workoutSessions={data.workoutSessions}
                    workoutSets={data.workoutSets}
                    activities={activities}
                    bodyScans={data.bodyScans}
                    signals={signals}
                    onOpenActivityLog={(type) =>
                      setActivityModal({ open: true, type, existing: null })
                    }
                    telemetry={data.telemetry}
                    onOpenDetail={setDetailItem}
                    onOpenBodyScan={(scanType) =>
                      setScanModal({ open: true, scanType })
                    }
                    onDeleteBodyScan={handleDeleteBodyScan}
                  />
                )}

                {tab === "goals" && (
                  <GoalsView
                    key={data.profile?.user_id || "goals"}
                    profile={data.profile}
                    userEmail={session.user.email}
                    goals={data.goals}
                    exercises={data.exercises}
                    weekSummary={weekSummary}
                    monthSummary={monthSummary}
                    latestBodyScan={latestBodyScan}
                    exerciseRecords={exerciseRecords}
                    health={health}
                    installPromptEvent={installPromptEvent}
                    onInstallPwa={handleInstallPwa}
                    onCreateGoal={handleCreateGoal}
                    onUpdateGoal={handleUpdateGoal}
                    onDeleteGoal={handleDeleteGoal}
                    onUpdateProfile={handleUpdateProfile}
                    onCheckHealth={runHealthCheck}
                    onExportJson={handleExportJson}
                    onSignOut={handleSignOut}
                    onToast={pushToast}
                    onDataChanged={(syncedAt) => {
                      setLastSyncedAt(syncedAt);
                      return refreshData(session.user);
                    }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Frosted Mobile Bottom Navigation (4 crisp tabs) */}
      <nav className="mobile-bottom-nav" aria-label="Bottom navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`mob-tab ${tab === id ? "active" : ""}`}
            onClick={() => openTab(id)}
          >
            {tab === id && (
              <motion.span
                layoutId="tab-highlight"
                className="mob-tab-highlight"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <Icon size={20} strokeWidth={tab === id ? 2.4 : 1.9} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Modals */}
      {detailItem && (
        <ActivityDetailModal
          key={detailItem.raw.id}
          item={detailItem.raw}
          kind={detailItem.kind}
          activities={data.activities}
          workoutSets={data.workoutSets}
          customTypes={data.profile?.custom_activity_types || []}
          onEdit={() => {
            setDetailItem(null);
            setActivityModal({
              open: true,
              type: detailItem.raw.activity_type,
              existing: detailItem.raw,
            });
          }}
          onDelete={() => {
            setDetailItem(null);
            if (detailItem.kind === "gym") handleDeleteSession(detailItem.raw);
            else handleDeleteActivity(detailItem.raw);
          }}
          onClose={() => setDetailItem(null)}
        />
      )}

      {activityModal.open && (
        <ActivityLogModal
          open
          initialType={activityModal.type}
          customTypes={data.profile?.custom_activity_types || []}
          existingActivity={activityModal.existing}
          onSave={handleSaveActivity}
          onClose={() =>
            setActivityModal({ open: false, type: "badminton", existing: null })
          }
        />
      )}

      {scanModal.open && (
        <BodyScanModal
          open
          initialScanType={scanModal.scanType}
          onSave={handleSaveBodyScan}
          onClose={() => setScanModal({ open: false, scanType: "weigh_in" })}
        />
      )}

      {plateModal.open && (
        <PlateCalcSheet
          key={plateModal.weight}
          open
          initialWeight={plateModal.weight}
          onClose={() => setPlateModal({ open: false, weight: 60 })}
        />
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
