import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Trash2,
  Edit3,
  Download,
  LogOut,
  RefreshCw,
  Smartphone,
  Watch,
  X,
  Pause,
  Play,
  Copy,
  KeyRound,
  Link2,
  Upload,
  ChevronDown,
} from "lucide-react";
import { Segmented } from "./Segmented";
import { PageBanner } from "./PageBanner";
import { Art } from "./Art";
import {
  BODY_LOOK,
  BUILT_IN_ACTIVITY_TYPES,
  getActivityMeta,
} from "../data/defaults";
import { evaluateGoal } from "../lib/metrics";
import {
  getEdgeFunctionUrl,
  intervalsStatus,
  intervalsConnect,
  intervalsRunSync,
  intervalsDisconnect,
  listWatchTokens,
  createWatchToken,
  revokeWatchToken,
} from "../lib/supabase";
import { Modal } from "./Modal";

const withUnit = (value, unit) =>
  unit === "%" ? `${value}%` : unit === "idx" ? `${value}` : `${value} ${unit}`;

export function GoalsView({
  initialTab,
  profile,
  userEmail,
  goals,
  exercises,
  weekSummary,
  monthSummary,
  latestBodyScan,
  exerciseRecords,
  health,
  installPromptEvent,
  onInstallPwa,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
  onUpdateProfile,
  onCheckHealth,
  onExportJson,
  onRestoreBackup,
  lastBackupAt,
  onSignOut,
  onToast,
  onDataChanged,
}) {
  const [subTab, setSubTab] = useState(initialTab);
  const [backupBusy, setBackupBusy] = useState(false);
  const restoreRef = useRef(null);
  const runBackup = async (action) => {
    setBackupBusy(true);
    await action();
    setBackupBusy(false);
  };
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [displayName, setDisplayName] = useState(profile?.display_name || "");
  const [heightCm, setHeightCm] = useState(profile?.height_cm ?? 181);
  const [weekStart, setWeekStart] = useState(
    profile?.week_starts_on || "monday",
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Integrations state (loaded lazily when visiting Settings tab)
  const [icuInfo, setIcuInfo] = useState(null);
  const [icuErr, setIcuErr] = useState("");
  const [icuBusy, setIcuBusy] = useState(false);
  const [icuApiKey, setIcuApiKey] = useState("");
  const [icuAthleteId, setIcuAthleteId] = useState("0");
  const [tokens, setTokens] = useState([]);
  const [tokensErr, setTokensErr] = useState("");
  const [freshToken, setFreshToken] = useState("");
  const [tokenBusy, setTokenBusy] = useState(false);

  useEffect(() => {
    if (subTab !== "settings") return;
    let active = true;
    intervalsStatus()
      .then((res) => {
        if (active) {
          setIcuInfo(res);
          setIcuErr("");
        }
      })
      .catch((err) => {
        if (active) setIcuErr(err.message || "Please try again later.");
      });
    listWatchTokens()
      .then((res) => {
        if (active) {
          setTokens(res.tokens || []);
          setTokensErr("");
        }
      })
      .catch((err) => {
        if (active) setTokensErr(err.message || "Please try again later.");
      });
    return () => {
      active = false;
    };
  }, [subTab]);

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast?.(`${label} copied!`, "success");
    } catch {
      onToast?.("Copy failed — select and copy manually.", "error");
    }
  };

  const handleConnectIntervals = async (e) => {
    e.preventDefault();
    if (!icuApiKey.trim()) return;
    setIcuBusy(true);
    try {
      const res = await intervalsConnect(
        icuApiKey.trim(),
        icuAthleteId.trim() || "0",
      );
      setIcuApiKey("");
      setIcuInfo({
        connected: true,
        athleteId: res.athleteId,
        lastSyncedAt: null,
      });
      onToast?.(
        `Intervals.icu connected (Athlete ${res.athleteId})!`,
        "success",
      );
    } catch (err) {
      onToast?.(err.message, "error");
    } finally {
      setIcuBusy(false);
    }
  };

  const handleSyncIntervals = async () => {
    setIcuBusy(true);
    try {
      const res = await intervalsRunSync({ lookbackDays: 60 });
      onToast?.(
        `Synced ${res.activitiesCount} workouts & ${res.wellnessCount} wellness days!`,
        "success",
      );
      setIcuInfo((prev) => ({
        ...(prev || {}),
        connected: true,
        lastSyncedAt: res.lastSyncedAt,
        lastActivitiesCount: res.activitiesCount,
        lastWellnessCount: res.wellnessCount,
      }));
      await onDataChanged?.(res.lastSyncedAt);
    } catch (err) {
      onToast?.(err.message, "error");
    } finally {
      setIcuBusy(false);
    }
  };

  const handleDisconnectIntervals = async () => {
    setIcuBusy(true);
    try {
      await intervalsDisconnect();
      setIcuInfo({ connected: false, athleteId: null });
      onToast?.("Intervals.icu disconnected.", "info");
    } catch (err) {
      onToast?.(err.message, "error");
    } finally {
      setIcuBusy(false);
    }
  };

  const handleGenerateToken = async () => {
    setTokenBusy(true);
    try {
      const res = await createWatchToken("Amazfit T-Rex 3");
      setFreshToken(res.token);
      setTokens((prev) => [res.meta, ...prev]);
      onToast?.(
        "Watch token created — copy it now (shown only once).",
        "success",
      );
    } catch (err) {
      onToast?.(err.message, "error");
    } finally {
      setTokenBusy(false);
    }
  };

  const handleRevokeToken = async (id) => {
    setTokenBusy(true);
    try {
      await revokeWatchToken(id);
      setTokens((prev) => prev.filter((t) => t.id !== id));
      onToast?.("Token revoked.", "info");
    } catch (err) {
      onToast?.(err.message, "error");
    } finally {
      setTokenBusy(false);
    }
  };

  const ingestUrl = getEdgeFunctionUrl("watch-telemetry-ingest");

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        display_name: displayName.trim() || "Athlete",
        height_cm: Number(heightCm) || 181,
        week_starts_on: weekStart,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const goalContext = {
    weekSummary,
    monthSummary,
    latestBodyScan,
    exerciseRecords,
  };
  const activeGoals = goals.filter((g) => g.status === "active");

  return (
    <div className="stack">
      <PageBanner
        place={subTab === "goals" ? "court" : "camp"}
        title={subTab === "goals" ? "Goals" : "Settings"}
        text={
          subTab === "settings"
            ? "Your profile, your watch and your backups."
            : activeGoals.length > 0
              ? `${activeGoals.filter((g) => evaluateGoal(g, goalContext).met).length} of ${activeGoals.length} goals reached.`
              : "Pick one thing to aim for."
        }
      />

      <div className="page-tools">
        <Segmented
          label="Goals or settings"
          options={[
            { key: "goals", label: `Goals (${goals.length})` },
            { key: "settings", label: "Settings & sync" },
          ]}
          value={subTab}
          onChange={setSubTab}
        />
        {subTab === "goals" && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setEditingGoal(null);
              setGoalModalOpen(true);
            }}
          >
            <Plus size={16} /> New goal
          </button>
        )}
      </div>

      {/* ── CUSTOM GOALS ENGINE ─────────────────────────────────────────── */}
      {subTab === "goals" && (
        <div className={goals.length > 0 ? "goal-list" : ""}>
          {goals.length === 0 ? (
            <div className="empty-state">
              <p>
                No goals yet. Aim for a number of sessions a week, a body weight
                or a lift.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingGoal(null);
                  setGoalModalOpen(true);
                }}
              >
                <Plus size={16} /> New goal
              </button>
            </div>
          ) : (
            goals.map((g) => {
              const ev = evaluateGoal(g, goalContext);
              const paused = g.status === "paused";
              const sport =
                g.category === "activity"
                  ? getActivityMeta(
                      g.activity_type,
                      profile?.custom_activity_types,
                    )
                  : null;

              return (
                <article
                  key={g.id}
                  className={`goal ${paused ? "paused" : ""}`}
                  style={{ "--sport": (sport || BODY_LOOK[g.metric])?.color }}
                >
                  <div
                    className="row-between"
                    style={{ alignItems: "flex-start" }}
                  >
                    <span className="goal-art">
                      <Art
                        name={sport?.key || BODY_LOOK[g.metric]?.art || "gym"}
                      />
                    </span>

                    <div className="row" style={{ gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title={paused ? "Resume goal" : "Pause goal"}
                        onClick={() =>
                          onUpdateGoal(g.id, {
                            status: paused ? "active" : "paused",
                          })
                        }
                      >
                        {paused ? <Play size={14} /> : <Pause size={14} />}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title="Edit goal"
                        onClick={() => {
                          setEditingGoal(g);
                          setGoalModalOpen(true);
                        }}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title="Delete goal"
                        onClick={() => onDeleteGoal(g)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <h3>{g.title}</h3>
                  <div className="goal-value">
                    {ev.current ?? "–"}
                    <span>
                      {" "}
                      {g.direction === "at_most" ? "down to" : "of"}{" "}
                      {withUnit(Number(g.target_value), g.unit)}
                    </span>
                  </div>
                  {ev.pct > 0 && (
                    <div className="target-track" aria-hidden="true">
                      <span style={{ width: `${ev.pct}%` }} />
                    </div>
                  )}
                  <p>
                    {paused
                      ? "Paused"
                      : [
                          ev.met
                            ? `Reached ${ev.periodLabel}`.trim()
                            : ev.current == null
                              ? "Not measured yet"
                              : `${withUnit(Math.abs(Math.round((ev.current - ev.target) * 10) / 10), g.unit)} to go ${ev.periodLabel}`.trim(),
                          g.target_date &&
                            `by ${new Date(`${g.target_date}T12:00`).toLocaleDateString(undefined, { month: "long", day: "numeric" })}`,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                  </p>
                  {g.notes && <p className="small">{g.notes}</p>}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ── SETTINGS & SYNC GUIDE ───────────────────────────────────────── */}
      {subTab === "settings" && (
        <div className="stack">
          <form onSubmit={handleSaveProfile} className="card stack-sm">
            <h3>Profile &amp; Preferences</h3>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label className="label" htmlFor="prof-name">
                  Display Name
                </label>
                <input
                  id="prof-name"
                  className="input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="prof-height">
                  Height (cm)
                </label>
                <input
                  id="prof-height"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.5"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                />
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label className="label" htmlFor="prof-week">
                  Week Starts On
                </label>
                <select
                  id="prof-week"
                  className="select"
                  value={weekStart}
                  onChange={(e) => setWeekStart(e.target.value)}
                >
                  <option value="monday">Monday</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>
            </div>
            <div
              className="row"
              style={{
                justifyContent: "space-between",
                flexWrap: "wrap",
                marginTop: 4,
              }}
            >
              <span className="tiny muted">Signed in as {userEmail}</span>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={savingProfile}
              >
                {savingProfile ? "Saving…" : "Save Preferences"}
              </button>
            </div>
          </form>

          {/* Install PWA */}
          <div className="card stack-sm">
            <div className="row" style={{ gap: 8 }}>
              <Smartphone size={18} color="var(--accent)" />
              <h3>Install App (Android &amp; iOS)</h3>
            </div>
            <p className="small secondary">
              Add fitnessOS to your home screen to open it like any other app.
              It also opens without a connection.
            </p>
            {installPromptEvent ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ alignSelf: "flex-start" }}
                onClick={onInstallPwa}
              >
                Install fitnessOS
              </button>
            ) : (
              <div className="tiny muted" style={{ lineHeight: 1.6 }}>
                <strong>Android Chrome:</strong> Menu (⋮) →{" "}
                <em>Add to Home screen / Install app</em>.<br />
                <strong>iPhone Safari:</strong> Share button →{" "}
                <em>Add to Home Screen</em>.
              </div>
            )}
          </div>

          {/* Free Intervals.icu Auto-Sync (Zepp → Intervals.icu → fitnessOS) */}
          <div className="card stack-sm">
            <div className="row-between" style={{ flexWrap: "wrap" }}>
              <div className="row" style={{ gap: 8 }}>
                <Link2 size={18} color="var(--accent)" />
                <h3>Watch data (Zepp through Intervals.icu)</h3>
              </div>
              {icuInfo?.connected && (
                <span className="badge badge-success">Connected</span>
              )}
            </div>
            <p className="small secondary">
              Brings in your workouts, sleep, heart rate and fitness trend by
              itself. To connect, copy your free API key from{" "}
              <em>intervals.icu → Settings → Developer Settings</em>.
            </p>
            {icuErr ? (
              <div className="banner warn tiny">
                <span>Could not load Intervals.icu status: {icuErr}</span>
              </div>
            ) : icuInfo?.connected ? (
              <div className="stack-sm">
                <div className="tiny muted">
                  Athlete ID: <span className="mono">{icuInfo.athleteId}</span>
                  {icuInfo.lastSyncedAt
                    ? ` • Last sync: ${new Date(icuInfo.lastSyncedAt).toLocaleString()}`
                    : ""}
                </div>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={icuBusy}
                    onClick={handleSyncIntervals}
                  >
                    <RefreshCw size={14} /> {icuBusy ? "Syncing…" : "Sync now"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={icuBusy}
                    onClick={handleDisconnectIntervals}
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConnectIntervals} className="stack-sm">
                <div className="grid-2" style={{ gap: 8 }}>
                  <div className="field">
                    <label className="label" htmlFor="icu-key">
                      Personal API Key
                    </label>
                    <input
                      id="icu-key"
                      type="password"
                      autoComplete="new-password"
                      className="input mono"
                      placeholder="Paste key from Developer Settings"
                      value={icuApiKey}
                      onChange={(e) => setIcuApiKey(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="icu-aid">
                      Athlete ID (optional)
                    </label>
                    <input
                      id="icu-aid"
                      type="text"
                      className="input mono"
                      placeholder="0 (auto)"
                      value={icuAthleteId}
                      onChange={(e) => setIcuAthleteId(e.target.value)}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  style={{ alignSelf: "flex-start" }}
                  disabled={icuBusy}
                >
                  {icuBusy ? "Checking…" : "Verify & Connect Intervals.icu"}
                </button>
              </form>
            )}
          </div>

          <details className="card">
            <summary className="row" style={{ gap: 8, cursor: "pointer" }}>
              <Watch size={18} color="var(--teal)" />
              <h3>Advanced: direct watch link</h3>
              <ChevronDown
                size={16}
                color="var(--text-muted)"
                style={{ marginLeft: "auto" }}
              />
            </summary>
            <div className="stack-sm" style={{ marginTop: 12 }}>
              <p className="small secondary">
                Only needed if you install the companion app from{" "}
                <code className="mono">watch-bridge/</code> on your watch. Paste
                the address and a watch token into its settings in the Zepp app.
              </p>

              {ingestUrl && (
                <div
                  className="list-item"
                  style={{ padding: "8px 12px", gap: 8 }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="tiny muted">Address</div>
                    <div
                      className="mono tiny"
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {ingestUrl}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copyText(ingestUrl, "Endpoint URL")}
                  >
                    <Copy size={13} /> Copy
                  </button>
                </div>
              )}

              {freshToken && (
                <div
                  className="banner warn"
                  style={{
                    flexDirection: "column",
                    alignItems: "stretch",
                    gap: 8,
                  }}
                >
                  <div className="tiny" style={{ fontWeight: 700 }}>
                    Copy this token now — it will never be shown again:
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <code
                      className="mono tiny"
                      style={{ flex: 1, wordBreak: "break-all" }}
                    >
                      {freshToken}
                    </code>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => copyText(freshToken, "Watch token")}
                    >
                      <Copy size={13} /> Copy
                    </button>
                  </div>
                </div>
              )}

              {tokensErr ? (
                <div className="banner warn tiny">
                  <span>Could not load watch tokens: {tokensErr}</span>
                </div>
              ) : (
                <div className="stack-sm">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ alignSelf: "flex-start" }}
                    disabled={tokenBusy}
                    onClick={handleGenerateToken}
                  >
                    <KeyRound size={14} /> Generate Watch Token
                  </button>
                  {tokens.map((t) => (
                    <div
                      key={t.id}
                      className="list-item"
                      style={{ padding: "8px 12px" }}
                    >
                      <div>
                        <div className="mono small">
                          {t.token_prefix}••••••••
                        </div>
                        <div className="tiny muted">
                          {t.label} •{" "}
                          {t.last_used_at
                            ? `Last used ${new Date(t.last_used_at).toLocaleString()}`
                            : "Never used yet"}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        disabled={tokenBusy}
                        onClick={() => handleRevokeToken(t.id)}
                        aria-label="Revoke token"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>

          {/* Sync Health, Export & Auth */}
          <div className="card stack-sm">
            <h3>Your data</h3>
            <p className="small secondary">
              The free database plan keeps no backups, so download one about
              once a month.{" "}
              {lastBackupAt
                ? `Last backup from this device: ${new Date(lastBackupAt).toLocaleDateString()}.`
                : "No backup from this device yet."}
            </p>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={backupBusy}
                onClick={() => runBackup(onExportJson)}
              >
                <Download size={14} />{" "}
                {backupBusy ? "Working…" : "Download backup"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={backupBusy}
                onClick={() => restoreRef.current.click()}
              >
                <Upload size={14} /> Restore from file
              </button>
              <input
                ref={restoreRef}
                type="file"
                accept=".json,application/json"
                aria-label="Backup file"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files[0];
                  e.target.value = "";
                  if (file) runBackup(() => onRestoreBackup(file));
                }}
              />
            </div>
            <p className="tiny muted">
              Restoring only adds what is missing. It never changes or deletes
              what you have.
            </p>
            <div className="row-between" style={{ flexWrap: "wrap" }}>
              <span className={`status-pill ${health?.ok ? "ok" : "err"}`}>
                <span className="dot" />
                {health?.ok ? "Connected" : "Not connected"}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onCheckHealth}
              >
                <RefreshCw size={14} /> Check connection
              </button>
            </div>
            <div className="row-wrap" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={onSignOut}
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {goalModalOpen && (
        <GoalEditorModal
          initial={editingGoal}
          exercises={exercises}
          customTypes={profile?.custom_activity_types || []}
          onSave={async (payload) => {
            if (editingGoal) {
              await onUpdateGoal(editingGoal.id, payload);
            } else {
              await onCreateGoal(payload);
            }
            setGoalModalOpen(false);
          }}
          onClose={() => setGoalModalOpen(false)}
        />
      )}
    </div>
  );
}

function GoalEditorModal({ initial, exercises, customTypes, onSave, onClose }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [category, setCategory] = useState(initial?.category || "activity");
  const [activityType, setActivityType] = useState(
    initial?.activity_type || "gym",
  );
  const [metric, setMetric] = useState(initial?.metric || "sessions");
  const [targetValue, setTargetValue] = useState(initial?.target_value ?? 3);
  const [baselineValue, setBaselineValue] = useState(
    initial?.baseline_value ?? "",
  );
  const [unit, setUnit] = useState(initial?.unit || "sessions");
  const [period, setPeriod] = useState(initial?.period || "weekly");
  const [direction, setDirection] = useState(initial?.direction || "at_least");
  const [targetDate, setTargetDate] = useState(initial?.target_date || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [saving, setSaving] = useState(false);

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat);
    if (nextCat === "activity") {
      setMetric("sessions");
      setUnit("sessions");
      setPeriod("weekly");
      setDirection("at_least");
    } else if (nextCat === "body_comp") {
      setMetric("body_fat_pct");
      setUnit("%");
      setPeriod("target_date");
      setDirection("at_most");
    } else if (nextCat === "strength") {
      setMetric(exercises[0]?.slug || "bench_press");
      setUnit("kg");
      setPeriod("target_date");
      setDirection("at_least");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || Number(targetValue) <= 0) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        category,
        activity_type: category === "activity" ? activityType : null,
        metric,
        target_value: Number(targetValue),
        baseline_value: baselineValue === "" ? null : Number(baselineValue),
        unit: unit.trim() || "units",
        period,
        direction,
        target_date: targetDate || null,
        notes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const allActivities = [
    ...BUILT_IN_ACTIVITY_TYPES,
    ...(customTypes || []).filter(
      (c) => !BUILT_IN_ACTIVITY_TYPES.some((b) => b.key === c.key),
    ),
  ];

  return (
    <Modal
      label={initial ? "Edit goal" : "Create goal"}
      onClose={onClose}
      keepOnBackdrop
      className="stack-sm drawer"
    >
      <div className="row-between">
        <h3>{initial ? "Edit Goal" : "Create Custom Goal"}</h3>
        <button
          type="button"
          className="btn btn-ghost btn-icon-sm"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="stack-sm">
        <div className="segmented">
          <button
            type="button"
            className={category === "activity" ? "active" : ""}
            onClick={() => handleCategoryChange("activity")}
          >
            Activity
          </button>
          <button
            type="button"
            className={category === "body_comp" ? "active" : ""}
            onClick={() => handleCategoryChange("body_comp")}
          >
            Body Comp
          </button>
          <button
            type="button"
            className={category === "strength" ? "active" : ""}
            onClick={() => handleCategoryChange("strength")}
          >
            Lift 1RM
          </button>
        </div>

        <div className="field">
          <label className="label" htmlFor="g-title">
            Goal Title
          </label>
          <input
            id="g-title"
            className="input"
            placeholder="e.g. Monthly Trek Elevation or Bench 100 kg"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        {category === "activity" && (
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label className="label" htmlFor="g-act">
                Activity Type
              </label>
              <select
                id="g-act"
                className="select"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
              >
                {allActivities.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="g-metric">
                Measure
              </label>
              <select
                id="g-metric"
                className="select"
                value={metric}
                onChange={(e) => {
                  setMetric(e.target.value);
                  setUnit(
                    e.target.value === "distance_km"
                      ? "km"
                      : e.target.value === "elevation_gain_m"
                        ? "m"
                        : e.target.value === "minutes"
                          ? "min"
                          : "sessions",
                  );
                }}
              >
                <option value="sessions">Sessions count</option>
                <option value="minutes">Total minutes</option>
                <option value="distance_km">Distance (km)</option>
                <option value="elevation_gain_m">Elevation gain (m)</option>
              </select>
            </div>
          </div>
        )}

        {category === "body_comp" && (
          <div className="field">
            <label className="label" htmlFor="g-bc">
              Body Metric
            </label>
            <select
              id="g-bc"
              className="select"
              value={metric}
              onChange={(e) => {
                const m = e.target.value;
                setMetric(m);
                setUnit(
                  m === "body_fat_pct"
                    ? "%"
                    : m === "visceral_fat"
                      ? "idx"
                      : "kg",
                );
                setDirection(
                  m === "skeletal_muscle_kg" ? "at_least" : "at_most",
                );
              }}
            >
              <option value="body_fat_pct">Body Fat %</option>
              <option value="weight_kg">Weight (kg)</option>
              <option value="skeletal_muscle_kg">Skeletal Muscle (kg)</option>
              <option value="visceral_fat">Visceral Fat Index</option>
            </select>
          </div>
        )}

        {category === "strength" && (
          <div className="field">
            <label className="label" htmlFor="g-ex">
              Exercise (Est. 1RM)
            </label>
            <select
              id="g-ex"
              className="select"
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
            >
              {exercises.map((ex) => (
                <option key={ex.slug} value={ex.slug}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid-3" style={{ gap: 10 }}>
          <div className="field">
            <label className="label" htmlFor="g-dir">
              Direction
            </label>
            <select
              id="g-dir"
              className="select"
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
            >
              <option value="at_least">At least (≥)</option>
              <option value="at_most">At most (≤)</option>
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="g-target">
              Target
            </label>
            <input
              id="g-target"
              inputMode="decimal"
              className="input mono"
              type="number"
              step="0.1"
              min="0.1"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="g-unit">
              Unit
            </label>
            <input
              id="g-unit"
              className="input"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label className="label" htmlFor="g-period">
              Timeframe
            </label>
            <select
              id="g-period"
              className="select"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="weekly">Weekly (Mon–Sun)</option>
              <option value="monthly">Monthly</option>
              <option value="target_date">By Target Date</option>
            </select>
          </div>
          {period === "target_date" ? (
            <div className="field">
              <label className="label" htmlFor="g-date">
                Target Date
              </label>
              <input
                id="g-date"
                className="input"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          ) : (
            <div className="field">
              <label className="label" htmlFor="g-base">
                Baseline (optional)
              </label>
              <input
                id="g-base"
                inputMode="decimal"
                className="input mono"
                type="number"
                step="0.1"
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
              />
            </div>
          )}
        </div>

        {period === "target_date" && (
          <div className="field">
            <label className="label" htmlFor="g-base2">
              Starting Baseline (optional, helps progress %)
            </label>
            <input
              id="g-base2"
              inputMode="decimal"
              className="input mono"
              type="number"
              step="0.1"
              value={baselineValue}
              onChange={(e) => setBaselineValue(e.target.value)}
            />
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor="g-notes">
            Note (optional)
          </label>
          <input
            id="g-notes"
            className="input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Why this goal matters"
          />
        </div>

        <div
          className="row"
          style={{ justifyContent: "flex-end", marginTop: 6 }}
        >
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : initial ? "Update Goal" : "Create Goal"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
