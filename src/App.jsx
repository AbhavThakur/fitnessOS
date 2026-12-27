import React, {
  lazy,
  Suspense,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import {
  Home,
  Dumbbell,
  TrendingUp,
  Target,
  Settings,
  Zap,
  RefreshCw,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import {
  getSupabase,
  checkConnectionHealth,
  ensureUserSeeded,
  completeUserOnboarding,
  fetchAllUserData,
  fetchWatchData,
  fetchBackup,
  restoreBackup,
  saveHabitDay,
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
  saveAvatar,
  watchStatus,
  watchSync,
  deleteAccount,
} from "./lib/supabase";
import {
  getCurrentWeekRange,
  getCurrentMonthRange,
  summarizeWindow,
  computeExerciseRecords,
  computeBodyCompDeltas,
  suggestNextTarget,
  dropLoggedWatchGym,
  isFromWatch,
  isTrainingActivity,
  pickNextRoutine,
} from "./lib/metrics";
import {
  computeConsistencyScore,
  computeReadinessTheme,
  computeSignals,
  todayIsoKey,
} from "./lib/coach";
import { countWeekStreak } from "./lib/trends";
import { applyTheme, loadTheme, saveTheme } from "./lib/theme";
import { parseBackup } from "./lib/backup";
import { forgetDevice } from "./lib/push";
import {
  clearLocalAccount,
  loadCachedData,
  loadLastUser,
  saveCachedData,
  saveLastUser,
} from "./lib/localCache";
import { AuthScreen } from "./components/AuthScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Overview } from "./components/Overview";
import { isInstalled, startSteps, thisDevice } from "./lib/install";
import { catchGoogleReturn } from "./lib/googleReturn";
import { AvatarContext, readAvatar } from "./lib/avatar";
import { isPasswordReturn } from "./lib/passwordReturn";
import { withNewExercises } from "./data/defaults";
import { NewPasswordSheet } from "./components/NewPasswordSheet";
import { TopBar } from "./components/TopBar";
import { QuickLogDrawer } from "./components/QuickLogDrawer";
import { ScreenSkeleton } from "./components/Skeleton";
import { WelcomePage } from "./components/WelcomePage";
import { ToastStack, ConfirmModal } from "./components/Toast";

const SCREENS = {
  OnboardingWizard: () => import("./components/OnboardingWizard"),
  TrainView: () => import("./components/TrainView"),
  ProgressView: () => import("./components/ProgressView"),
  GoalsView: () => import("./components/GoalsView"),
  SettingsView: () => import("./components/SettingsView"),
  GetStarted: () => import("./components/GetStarted"),
  ActivityDetailModal: () => import("./components/ActivityDetailModal"),
  ActivityLogModal: () => import("./components/ActivityLogModal"),
  BodyScanModal: () => import("./components/BodyScanModal"),
  PlateCalcSheet: () => import("./components/PlateCalcSheet"),
};
const lazyScreen = (name) =>
  lazy(() => SCREENS[name]().then((m) => ({ default: m[name] })));

const OnboardingWizard = lazyScreen("OnboardingWizard");
const TrainView = lazyScreen("TrainView");
const ProgressView = lazyScreen("ProgressView");
const GoalsView = lazyScreen("GoalsView");
const SettingsView = lazyScreen("SettingsView");
const GetStarted = lazyScreen("GetStarted");
const ActivityDetailModal = lazyScreen("ActivityDetailModal");
const ActivityLogModal = lazyScreen("ActivityLogModal");
const BodyScanModal = lazyScreen("BodyScanModal");
const PlateCalcSheet = lazyScreen("PlateCalcSheet");

const NAV_ITEMS = [
  { id: "today", label: "Overview", icon: Home },
  { id: "train", label: "Workouts", icon: Dumbbell },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "goals", label: "Goals", icon: Target },
  // On a phone it opens from the top bar
  { id: "settings", label: "Settings", icon: Settings, sidebarOnly: true },
];

/** "#/progress/recovery" opens Progress on its Recovery tab. */
function readRoute() {
  const [, tab, section] = window.location.hash.split("/");
  // Settings used to be a part of Goals, and old links still say so
  if (tab === "goals" && section === "settings")
    return { tab: "settings", section: null };
  return NAV_ITEMS.some((n) => n.id === tab)
    ? { tab, section: section || null }
    : { tab: "today", section: null };
}

const openTab = (id, section = null) => {
  window.location.hash = `/${id}${section ? `/${section}` : ""}`;
};

const SIDEBAR_KEY = "fitnessos_sidebar";

const AUTO_SYNC_MS = 5 * 60000;
const AWAY_MS = 30000;
const LAST_BACKUP_KEY = "fitnessos_last_backup";
const startedKey = (userId) => `fitnessos_started_${userId}`;
const isBackFromGoogle = catchGoogleReturn();
// Read before the sign-in library clears the address
const isBackForPassword = isPasswordReturn(window.location);

const isOfflineError = (err) =>
  !navigator.onLine ||
  isAuthRetryableFetchError(err) ||
  /failed to fetch|load failed|networkerror/i.test(err?.message || "");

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
  const [{ tab, section }, setRoute] = useState(readRoute);
  useEffect(() => {
    const onHashChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  const [theme, setTheme] = useState(loadTheme);
  useEffect(() => applyTheme(theme), [theme]);
  // The page goes dark in the evening by itself, unless a theme was picked
  useEffect(() => {
    const timer = setInterval(() => setTheme(loadTheme()), 60000);
    return () => clearInterval(timer);
  }, []);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    saveTheme(next);
    setTheme(next);
  };
  const [collapsed, setCollapsed] = useState(
    () =>
      (localStorage.getItem(SIDEBAR_KEY) ||
        (window.innerWidth < 1100 ? "closed" : "open")) === "closed",
  );
  const toggleSidebar = () => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "open" : "closed");
    setCollapsed(!collapsed);
  };
  const [quickLogOpen, setQuickLogOpen] = useState(false);

  // Day shown on the Overview; null follows today, also past midnight
  const [day, setDay] = useState(null);
  const selectDay = (key) => setDay(key >= todayIsoKey() ? null : key);
  const viewDate = day ? new Date(`${day}T12:00`) : new Date();
  const moveDay = (step) => {
    const next = new Date(viewDate);
    next.setDate(next.getDate() + step);
    selectDay(todayIsoKey(next));
  };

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
  const [lastBackupAt, setLastBackupAt] = useState(() =>
    localStorage.getItem(LAST_BACKUP_KEY),
  );

  const pushToast = useCallback((message, type = "info") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(
      () => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      },
      type === "error" ? 7000 : 3800,
    );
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
    if (!installPromptEvent) return false;
    installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    const isAccepted = choice.outcome === "accepted";
    if (isAccepted) {
      pushToast("fitnessOS is on your home screen.", "success");
    }
    setInstallPromptEvent(null);
    return isAccepted;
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

    const showLastUser = () => {
      const user = loadLastUser();
      if (!active || !user) return;
      setSession((prev) => prev || { user });
      setAuthReady(true);
    };
    // Renewing a login without a connection keeps retrying for up to 30 seconds
    const offlineTimer = setTimeout(showLastUser, navigator.onLine ? 4000 : 0);

    checkConnectionHealth().then((res) => {
      if (active) setHealth((prev) => prev || res);
    });
    supabase.auth.getSession().then(({ data: { session: s }, error }) => {
      clearTimeout(offlineTimer);
      if (!active) return;
      if (!s && isAuthRetryableFetchError(error)) {
        showLastUser();
      } else {
        setSession(s);
      }
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      // getSession above handles the first load, and this event reports no user when offline
      if (!active || event === "INITIAL_SESSION") return;
      setSession(s);
    });

    return () => {
      active = false;
      clearTimeout(offlineTimer);
      subscription.unsubscribe();
    };
  }, [runHealthCheck]);

  useEffect(() => {
    if (session?.access_token) saveLastUser(session.user);
  }, [session]);

  // Seed & load user data on sign-in
  const refreshData = useCallback(
    async (user) => {
      if (!user?.id) return;
      setLoadingData(true);
      try {
        if (!navigator.onLine) throw new Error("No connection.");
        // Without a login the database answers with no rows, which looks like a new account
        const { data: auth, error: authErr } =
          await getSupabase().auth.getSession();
        if (!auth.session) throw authErr || new Error("Please sign in again.");
        const existing = await ensureUserSeeded(user);
        if (!existing?.onboarding_completed) {
          // To the database, an account deleted on another device looks brand new
          const { error: userErr } = await getSupabase().auth.getUser();
          if (userErr) {
            if (isAuthRetryableFetchError(userErr)) throw userErr;
            await getSupabase().auth.signOut({ scope: "local" });
            await clearLocalAccount();
            setData(EMPTY_STATE);
            pushToast("Please sign in again.", "info");
            return;
          }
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
        if (isOfflineError(err)) {
          setHealth({
            ok: false,
            reason: "offline",
            message: "No connection. Showing the data saved on this device.",
          });
          return;
        }
        if (err.code === "42P01" || /relation .* does not exist/i.test(msg)) {
          setHealth({
            ok: false,
            reason: "schema_missing",
            message: "The database is not set up yet.",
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
    loadCachedData(activeUserId).then((cached) => {
      if (cancelled) return;
      setData((prev) =>
        prev.profile?.user_id === activeUserId ? prev : cached || EMPTY_STATE,
      );
      refreshData({ id: activeUserId });
    });
    const reload = () => refreshData({ id: activeUserId });
    window.addEventListener("online", reload);
    return () => {
      cancelled = true;
      window.removeEventListener("online", reload);
    };
  }, [activeUserId, refreshData]);

  useEffect(() => {
    if (!data.profile) return undefined;
    const timer = setTimeout(
      () => saveCachedData(data.profile.user_id, data),
      1500,
    );
    return () => clearTimeout(timer);
  }, [data]);

  const loadedUserId = data.profile?.user_id || null;

  // Fetch the other screens in the background so switching tabs is instant
  useEffect(() => {
    if (!loadedUserId) return undefined;
    const timer = setTimeout(() => {
      for (const load of Object.values(SCREENS)) load().catch(() => {});
    }, 2000);
    return () => clearTimeout(timer);
  }, [loadedUserId]);

  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  // null until the server has answered
  const [watchConnected, setWatchConnected] = useState(null);
  const [firstSteps, setFirstSteps] = useState(null);
  const [needsPassword, setNeedsPassword] = useState(isBackForPassword);
  const closeNewPassword = () => {
    window.history.replaceState(null, "", window.location.pathname);
    setNeedsPassword(false);
  };
  const exercises = useMemo(
    () => withNewExercises(data.exercises),
    [data.exercises],
  );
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
        const status = await watchStatus();
        setWatchConnected(status.connected);
        let syncedAt = status.lastSyncedAt;
        const age = Date.now() - new Date(syncedAt || 0).getTime();
        const shouldSync = status.connected && (manual || age >= AUTO_SYNC_MS);
        if (shouldSync)
          syncedAt = (await watchSync(status.service)).lastSyncedAt;
        setLastSyncedAt(status.connected ? syncedAt : null);
        if (manual) {
          await refreshData({ id: activeUserId });
        } else if (shouldSync) {
          const recent = await fetchWatchData(activeUserId, {
            recentOnly: true,
          });
          const since = new Date(recent.since);
          setData((prev) =>
            prev.profile?.user_id === activeUserId
              ? {
                  ...prev,
                  telemetry: recent.telemetry,
                  activities: [
                    ...recent.activities,
                    ...prev.activities.filter(
                      (a) => new Date(a.started_at) < since,
                    ),
                  ],
                }
              : prev,
          );
        }
      } catch (err) {
        if (manual) {
          if (!isOfflineError(err))
            pushToast(`Could not get watch data: ${err.message}`, "error");
          await refreshData({ id: activeUserId });
        } else {
          console.warn("Automatic watch sync failed:", err.message);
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

  // What was changed on another device shows up on coming back to the app
  useEffect(() => {
    if (!loadedUserId) return undefined;
    let hiddenAt = 0;
    const reloadOnReturn = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS)
        refreshData({ id: loadedUserId });
    };
    document.addEventListener("visibilitychange", reloadOnReturn);
    return () =>
      document.removeEventListener("visibilitychange", reloadOnReturn);
  }, [loadedUserId, refreshData]);

  // Offered once per person and device, and never in the middle of a workout
  const canPrompt = Boolean(installPromptEvent);
  const isTraining = Boolean(activeDraft);
  useEffect(() => {
    if (!loadedUserId || watchConnected === null || isTraining) return;
    if (localStorage.getItem(startedKey(loadedUserId))) return;
    if (isBackFromGoogle) {
      localStorage.setItem(startedKey(loadedUserId), "1");
      return;
    }
    const steps = startSteps({
      device: thisDevice(),
      installed: isInstalled(),
      canPrompt,
      watchConnected,
    });
    if (steps.length > 0) setFirstSteps((was) => was || steps);
  }, [loadedUserId, watchConnected, isTraining, canPrompt]);
  const closeFirstSteps = () => {
    localStorage.setItem(startedKey(loadedUserId), "1");
    setFirstSteps(null);
  };
  const handleSynced = (syncedAt) => {
    setLastSyncedAt(syncedAt);
    return refreshData(session.user);
  };

  const syncLabel = syncing
    ? "Syncing…"
    : !health
      ? "Connecting…"
      : !health.ok
        ? "Offline"
        : lastSyncedAt
          ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
          : "Refresh";

  const savedAvatar = session?.user?.user_metadata?.avatar;
  const avatar = useMemo(
    () => readAvatar(savedAvatar, data.profile?.sex),
    [savedAvatar, data.profile?.sex],
  );
  // The signed-in user is updated by the auth listener
  const handleSaveAvatar = async (next) => {
    try {
      await saveAvatar(next);
      pushToast("Your look is saved.", "success");
      return true;
    } catch (err) {
      pushToast(`Could not save your look: ${err.message}`, "error");
      return false;
    }
  };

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
  const consistency = useMemo(
    () =>
      computeConsistencyScore({
        workoutSessions: data.workoutSessions,
        activities: activities.filter(isTrainingActivity),
        weeklyTarget: Number(data.profile?.preferred_gym_days) || 3,
        weekStartsOn,
      }),
    [
      data.workoutSessions,
      activities,
      data.profile?.preferred_gym_days,
      weekStartsOn,
    ],
  );
  const weekStreak = countWeekStreak(consistency.history);

  const handleCompleteOnboarding = async (config) => {
    try {
      await completeUserOnboarding(session.user, config);
      setNeedsOnboarding(false);
      await refreshData(session.user);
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
      await saveHabitDay(session.user.id, dateKey, { [habitKey]: nextVal });
    } catch (err) {
      setData((prev) => ({
        ...prev,
        profile: prev.profile
          ? { ...prev.profile, daily_habits: prevHabits }
          : prev.profile,
      }));
      pushToast(
        isOfflineError(err)
          ? "No connection, so this was not saved."
          : `Could not save: ${err.message}`,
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
      id: crypto.randomUUID(),
      routine_id: routine?.id || null,
      title: routine?.title || "Freestyle Workout",
      started_at: new Date().toISOString(),
      exercises: draftExercises,
      notes: "",
      rest_end_ms: null,
    });
    openTab("train");
  };

  const handleFinishDraft = async (sessionPayload, flatSets) => {
    if (flatSets.length === 0) {
      pushToast("Mark at least one set done before finishing.", "error");
      return false;
    }
    try {
      const { session: saved, sets } = await saveWorkoutSession(
        session.user.id,
        sessionPayload,
        flatSets,
      );
      setData((prev) => ({
        ...prev,
        workoutSessions: [
          saved,
          ...prev.workoutSessions.filter((s) => s.id !== saved.id),
        ],
        workoutSets: [
          ...sets,
          ...prev.workoutSets.filter((s) => s.session_id !== saved.id),
        ],
      }));
      setActiveDraft(null);
      pushToast(
        `Saved "${saved.title}" (${saved.working_sets} sets)!`,
        "success",
      );
      openTab("today");
      return true;
    } catch (err) {
      pushToast(
        isOfflineError(err)
          ? "No connection. Your workout is safe on this phone. Tap Finish again when you are online."
          : `Could not save workout: ${err.message}`,
        "error",
      );
      return false;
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
      message: "This permanently deletes the workout and its sets.",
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
      message: isFromWatch(a)
        ? "This removes it from fitnessOS. It stays in the app of your watch."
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
          if (isFromWatch(a)) {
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

  // ── Opening forms and removing entries ────────────────────────────────
  const openActivityLog = (type) =>
    setActivityModal({ open: true, type, existing: null });
  const openBodyScan = (scanType) => setScanModal({ open: true, scanType });
  const handleEditItem = (item) =>
    setActivityModal({
      open: true,
      type: item.raw.activity_type,
      existing: item.raw,
    });
  const handleDeleteItem = (item) =>
    item.kind === "gym"
      ? handleDeleteSession(item.raw)
      : handleDeleteActivity(item.raw);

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
      title: "Delete this entry?",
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

  const handleExportJson = async () => {
    try {
      const backup = await fetchBackup(session.user.id);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(backup)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `fitnessos-backup-${backup.exportedAt.slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      localStorage.setItem(LAST_BACKUP_KEY, backup.exportedAt);
      setLastBackupAt(backup.exportedAt);
      pushToast("Backup downloaded. Keep the file somewhere safe.", "success");
    } catch (err) {
      pushToast(`Backup failed: ${err.message}`, "error");
    }
  };

  const handleRestoreBackup = async (file) => {
    try {
      const backup = parseBackup(await file.text());
      const added = await restoreBackup(session.user.id, backup);
      await refreshData(session.user);
      pushToast(
        added > 0
          ? `Restored ${added.toLocaleString()} missing entries.`
          : "Nothing was missing. Your data is complete.",
        "success",
      );
    } catch (err) {
      pushToast(`Restore stopped: ${err.message}`, "error");
    }
  };

  // Signing out here must not sign out the person's other devices
  const leaveAccount = async (message) => {
    const supabase = getSupabase();
    // Reminders about this account must not reach the next person on this device
    await forgetDevice().catch(() => {});
    await supabase?.auth.signOut({ scope: "local" });
    setActiveDraft(null);
    setData(EMPTY_STATE);
    setSession(null);
    setWatchConnected(null);
    setFirstSteps(null);
    await clearLocalAccount();
    pushToast(message, "info");
  };

  const handleSignOut = () => leaveAccount("Signed out.");

  const handleDeleteAccount = async () => {
    await deleteAccount();
    // The account is gone, so only this device's sign-in is left to clear
    await leaveAccount("local", "Your account and data were deleted.");
  };

  // ── Render Gates ───────────────────────────────────────────────────────
  if (!authReady) {
    return (
      <WelcomePage>
        <strong style={{ color: "var(--air-ink)" }}>Opening fitnessOS…</strong>
      </WelcomePage>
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
        <Suspense fallback={null}>
          <OnboardingWizard
            user={session.user}
            onComplete={handleCompleteOnboarding}
          />
        </Suspense>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const nextRoutine = pickNextRoutine(data.routines, data.workoutSessions);

  return (
    <AvatarContext.Provider value={avatar}>
      <div className="app-shell" data-collapsed={collapsed}>
        {/* Desktop Sidebar */}
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">
              <Zap size={18} fill="currentColor" />
            </div>
            <div className="brand-name brand-text">fitnessOS</div>
          </div>

          <nav className="sidebar-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-item ${tab === id ? "active" : ""}`}
                aria-current={tab === id ? "page" : undefined}
                aria-label={label}
                title={collapsed ? label : undefined}
                onClick={() => openTab(id)}
              >
                <Icon size={18} />
                <span className="nav-label">{label}</span>
                {id === "train" && activeDraft && (
                  <span
                    className="badge badge-accent nav-label"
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
              onClick={() => syncWatch({ manual: true })}
              disabled={syncing}
              aria-label={`${syncLabel}. Get the latest watch data`}
              title={collapsed ? syncLabel : "Get the latest watch data"}
            >
              <span className="row nav-label" style={{ gap: 6 }}>
                <span className="dot" />
                {syncLabel}
              </span>
              <RefreshCw size={13} className={syncing ? "spin" : ""} />
            </button>
            <button
              type="button"
              className="nav-item"
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Open the sidebar" : "Close the sidebar"}
              onClick={toggleSidebar}
            >
              {collapsed ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
              <span className="nav-label">Collapse</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="main-wrap">
          <main className="main-content">
            <TopBar
              name={data.profile?.display_name || "Athlete"}
              viewDate={tab === "today" ? viewDate : null}
              isToday={!day}
              onMoveDay={moveDay}
              onToday={() => setDay(null)}
              weekStreak={weekStreak}
              theme={theme}
              onToggleTheme={toggleTheme}
              syncLabel={syncLabel}
              syncing={syncing}
              onSync={() => syncWatch({ manual: true })}
              onQuickLog={() => setQuickLogOpen(true)}
              onSettings={() => openTab("settings")}
            />

            {health && !health.ok && (
              <div
                className={`banner ${health.reason === "offline" ? "warn" : "error"}`}
                style={{ marginBottom: 16 }}
              >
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
              <ScreenSkeleton />
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={tab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <ErrorBoundary>
                    <Suspense fallback={<ScreenSkeleton />}>
                      {tab === "today" && (
                        <Overview
                          onSaveAvatar={handleSaveAvatar}
                          day={day}
                          onSelectDay={selectDay}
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
                          consistency={consistency}
                          weekStreak={weekStreak}
                          hasActiveDraft={Boolean(activeDraft)}
                          onStartWorkout={handleStartWorkout}
                          onResumeWorkout={() => openTab("train")}
                          onToggleHabit={handleToggleHabit}
                          onQuickLog={() => setQuickLogOpen(true)}
                          onOpenBodyScan={openBodyScan}
                          onOpenDetail={setDetailItem}
                          onEditItem={handleEditItem}
                          onDeleteItem={handleDeleteItem}
                          onNavigate={openTab}
                          onToast={pushToast}
                        />
                      )}

                      {tab === "train" && (
                        <TrainView
                          key={activeDraft?.started_at || "idle"}
                          routines={data.routines}
                          nextRoutine={nextRoutine}
                          exercises={exercises}
                          workoutSets={data.workoutSets}
                          exerciseRecords={exerciseRecords}
                          activeDraft={activeDraft}
                          isEasyDay={readiness?.mode === "recover"}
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
                          key={section}
                          initialTab={section || "activities"}
                          profile={data.profile}
                          workoutSessions={data.workoutSessions}
                          workoutSets={data.workoutSets}
                          activities={activities}
                          bodyScans={data.bodyScans}
                          signals={signals}
                          onOpenActivityLog={openActivityLog}
                          telemetry={data.telemetry}
                          onOpenDetail={setDetailItem}
                          onOpenBodyScan={openBodyScan}
                          onDeleteBodyScan={handleDeleteBodyScan}
                        />
                      )}

                      {tab === "goals" && (
                        <GoalsView
                          profile={data.profile}
                          goals={data.goals}
                          exercises={exercises}
                          weekSummary={weekSummary}
                          monthSummary={monthSummary}
                          latestBodyScan={latestBodyScan}
                          exerciseRecords={exerciseRecords}
                          onCreateGoal={handleCreateGoal}
                          onUpdateGoal={handleUpdateGoal}
                          onDeleteGoal={handleDeleteGoal}
                        />
                      )}

                      {tab === "settings" && (
                        <SettingsView
                          key={data.profile?.user_id}
                          profile={data.profile}
                          userEmail={session.user.email}
                          bodyScans={data.bodyScans}
                          health={health}
                          theme={theme}
                          canPrompt={canPrompt}
                          lastBackupAt={lastBackupAt}
                          onSaveWeight={handleSaveBodyScan}
                          onDeleteWeight={handleDeleteBodyScan}
                          onOpenBodyScan={openBodyScan}
                          onNavigate={openTab}
                          onUpdateProfile={handleUpdateProfile}
                          onInstall={handleInstallPwa}
                          onWatchChange={setWatchConnected}
                          onSynced={handleSynced}
                          onToggleTheme={toggleTheme}
                          onCheckHealth={runHealthCheck}
                          onExportJson={handleExportJson}
                          onRestoreBackup={handleRestoreBackup}
                          onSignOut={handleSignOut}
                          onDeleteAccount={handleDeleteAccount}
                          onToast={pushToast}
                          onSaveAvatar={handleSaveAvatar}
                          onShowSetup={() =>
                            setFirstSteps(["install", "connect"])
                          }
                        />
                      )}
                    </Suspense>
                  </ErrorBoundary>
                </motion.div>
              </AnimatePresence>
            )}
          </main>
        </div>

        {/* Mobile Bottom Navigation, with quick log in the middle */}
        <nav className="mobile-bottom-nav" aria-label="Bottom navigation">
          {NAV_ITEMS.filter((n) => !n.sidebarOnly).map(
            ({ id, label, icon: Icon }, i) => (
              <React.Fragment key={id}>
                {i === 2 && (
                  <button
                    type="button"
                    className="mob-log"
                    aria-label="Quick log"
                    onClick={() => setQuickLogOpen(true)}
                  >
                    <Plus size={24} strokeWidth={2.6} />
                  </button>
                )}
                <button
                  type="button"
                  className={`mob-tab ${tab === id ? "active" : ""}`}
                  aria-current={tab === id ? "page" : undefined}
                  onClick={() => openTab(id)}
                >
                  {tab === id && (
                    <motion.span
                      layoutId="tab-highlight"
                      className="mob-tab-highlight"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 34,
                      }}
                    />
                  )}
                  <Icon size={20} strokeWidth={tab === id ? 2.4 : 1.9} />
                  <span>{label}</span>
                </button>
              </React.Fragment>
            ),
          )}
        </nav>

        {quickLogOpen && (
          <QuickLogDrawer
            workoutLabel={
              activeDraft
                ? "Resume workout"
                : `Start ${nextRoutine?.title || "a workout"}`
            }
            onStartWorkout={() =>
              activeDraft
                ? openTab("train")
                : handleStartWorkout(nextRoutine || null)
            }
            onLogActivity={openActivityLog}
            onLogBody={openBodyScan}
            onClose={() => setQuickLogOpen(false)}
          />
        )}

        {/* Modals */}
        <Suspense fallback={null}>
          {firstSteps && !isTraining && (
            <GetStarted
              steps={firstSteps}
              canPrompt={canPrompt}
              isWatchConnected={Boolean(watchConnected)}
              onInstall={handleInstallPwa}
              onToast={pushToast}
              onSynced={handleSynced}
              onWatchChange={setWatchConnected}
              onClose={closeFirstSteps}
            />
          )}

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
                handleEditItem(detailItem);
              }}
              onDelete={() => {
                setDetailItem(null);
                handleDeleteItem(detailItem);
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
                setActivityModal({
                  open: false,
                  type: "badminton",
                  existing: null,
                })
              }
            />
          )}

          {scanModal.open && (
            <BodyScanModal
              open
              initialScanType={scanModal.scanType}
              onSave={handleSaveBodyScan}
              onClose={() =>
                setScanModal({ open: false, scanType: "weigh_in" })
              }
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
        </Suspense>

        <ConfirmModal
          open={Boolean(confirmState)}
          title={confirmState?.title}
          message={confirmState?.message}
          confirmLabel={confirmState?.confirmLabel}
          onConfirm={confirmState?.onConfirm}
          onCancel={() => setConfirmState(null)}
        />

        {needsPassword && (
          <NewPasswordSheet onToast={pushToast} onClose={closeNewPassword} />
        )}

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </AvatarContext.Provider>
  );
}

export default App;
