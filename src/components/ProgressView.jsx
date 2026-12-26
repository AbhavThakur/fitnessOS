import React, { useState } from "react";
import { Plus, Trash2, Edit3, Scale } from "lucide-react";
import { getActivityMeta, BUILT_IN_ACTIVITY_TYPES } from "../data/defaults";
import { routeToSvgPoints } from "../lib/gpx";
import { formatDuration } from "../lib/metrics";
import { computeConsistencyScore } from "../lib/coach";
import { SmoothTrendChart, ConsistencyBarChart } from "./Charts";
import { BodySilhouette } from "./BodySilhouette";
import { RecoveryPanel } from "./RecoveryPanel";

export function ProgressView({
  profile,
  workoutSessions,
  workoutSets,
  activities,
  bodyScans,
  signals,
  onOpenActivityLog,
  onEditActivity,
  onDeleteActivity,
  onDeleteSession,
  onOpenBodyScan,
  onDeleteBodyScan,
}) {
  const [subTab, setSubTab] = useState("activities");
  const [filterType, setFilterType] = useState("all");
  const [scanMetric, setScanMetric] = useState("body_fat_pct");
  const customTypes = profile?.custom_activity_types || [];

  // Combine activities + gym sessions for unified log
  const allEntries = [
    ...workoutSessions.map((w) => ({
      id: w.id,
      kind: "gym",
      type: "gym",
      title: w.title,
      started_at: w.started_at,
      duration_sec: w.duration_sec,
      raw: w,
    })),
    ...activities.map((a) => ({
      id: a.id,
      kind: "activity",
      type: String(a.activity_type || "other").toLowerCase(),
      title: a.title,
      started_at: a.started_at,
      duration_sec: a.duration_sec,
      raw: a,
    })),
  ].sort((a, b) => new Date(b.started_at) - new Date(a.started_at));

  const visibleEntries =
    filterType === "all"
      ? allEntries
      : allEntries.filter((e) => e.type === filterType);

  const usedCustomTypes = customTypes.filter(
    (ct) => !BUILT_IN_ACTIVITY_TYPES.some((b) => b.key === ct.key),
  );
  const filterOptions = [
    { key: "all", label: "All" },
    ...BUILT_IN_ACTIVITY_TYPES.filter((t) =>
      allEntries.some((e) => e.type === t.key),
    ),
    ...usedCustomTypes,
  ];

  // Body scans sorted chronological for trend chart
  const scansAsc = [...bodyScans].sort(
    (a, b) => new Date(a.measured_at) - new Date(b.measured_at),
  );
  const segmentalScan = scansAsc.findLast((s) => s.segmental);
  const metricMeta = {
    weight_kg: { label: "Weight", unit: "kg", color: "#f5b82e" },
    body_fat_pct: { label: "Body Fat %", unit: "%", color: "#38bdf8" },
    skeletal_muscle_kg: {
      label: "Skeletal Muscle",
      unit: "kg",
      color: "#22c55e",
    },
    visceral_fat: { label: "Visceral Fat", unit: "", color: "#f87171" },
  }[scanMetric];

  const scanPoints = scansAsc
    .filter((s) => s[scanMetric] != null)
    .map((s) => ({
      label: new Date(s.measured_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      value: Number(s[scanMetric]),
    }));

  // 12-week consistency history across ALL activity types
  const consistency = computeConsistencyScore({
    workoutSessions,
    activities,
    weeklyTarget: Number(profile?.preferred_gym_days) || 3,
    weeks: 8,
    weekStartsOn: profile?.week_starts_on || "monday",
  });

  // Real muscle category volume breakdown from working sets
  const muscleTally = {};
  let totalWorkingVol = 0;
  for (const s of workoutSets || []) {
    if (s.is_warmup || s.duration_sec != null) continue;
    const vol = (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
    if (vol <= 0) continue;
    const cat = s.category || "General";
    muscleTally[cat] = (muscleTally[cat] || 0) + vol;
    totalWorkingVol += vol;
  }
  const muscleRows = Object.entries(muscleTally)
    .map(([name, vol]) => ({
      name,
      pct: Math.round((vol / totalWorkingVol) * 100),
      vol: Math.round(vol),
    }))
    .sort((a, b) => b.vol - a.vol);

  return (
    <div className="stack">
      <div className="row-between" style={{ flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow">Multi-Sport &amp; Body Recomp</div>
          <h1 style={{ marginTop: 2 }}>Progress</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenBodyScan("full_scan")}
          >
            <Scale size={14} /> + Scan
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onOpenActivityLog("trekking")}
          >
            <Plus size={14} /> Log Activity
          </button>
        </div>
      </div>

      <div className="segmented">
        <button
          type="button"
          className={subTab === "activities" ? "active" : ""}
          onClick={() => setSubTab("activities")}
        >
          Activities
        </button>
        <button
          type="button"
          className={subTab === "recovery" ? "active" : ""}
          onClick={() => setSubTab("recovery")}
        >
          Recovery
        </button>
        <button
          type="button"
          className={subTab === "body" ? "active" : ""}
          onClick={() => setSubTab("body")}
        >
          Body
        </button>
        <button
          type="button"
          className={subTab === "analytics" ? "active" : ""}
          onClick={() => setSubTab("analytics")}
        >
          Analytics
        </button>
      </div>

      {/* ── ACTIVITIES ──────────────────────────────────────────────────── */}
      {subTab === "activities" && (
        <div className="stack-sm">
          <div className="row-wrap">
            {filterOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`chip ${filterType === opt.key ? "active" : ""}`}
                onClick={() => setFilterType(opt.key)}
              >
                {opt.emoji ? `${opt.emoji} ` : ""}
                {opt.label}
              </button>
            ))}
          </div>

          {visibleEntries.length === 0 ? (
            <div className="empty-state">
              <p className="small muted">No entries for this filter yet.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onOpenActivityLog(
                    filterType === "all" || filterType === "gym"
                      ? "badminton"
                      : filterType,
                  )
                }
              >
                <Plus size={14} /> Log Activity
              </button>
            </div>
          ) : (
            visibleEntries.map((entry) => {
              const meta = getActivityMeta(entry.type, customTypes);
              const svgRoute =
                entry.kind === "activity" && entry.raw.route_points
                  ? routeToSvgPoints(entry.raw.route_points, 220, 72, 6)
                  : null;

              return (
                <div key={entry.id} className="card card-tight stack-sm">
                  <div className="row-between" style={{ flexWrap: "wrap" }}>
                    <div className="row" style={{ minWidth: 0, flex: 1 }}>
                      <div
                        className="icon-tile"
                        style={{
                          background: `${meta.color}18`,
                          borderColor: `${meta.color}40`,
                        }}
                      >
                        {meta.emoji}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="small" style={{ fontWeight: 700 }}>
                          {entry.title}
                        </div>
                        <div className="tiny muted">
                          {new Date(entry.started_at).toLocaleDateString(
                            undefined,
                            {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            },
                          )}
                          {" • "}
                          {formatDuration(entry.duration_sec)}
                          {entry.kind === "activity" &&
                          entry.raw.source === "gpx"
                            ? " • GPX"
                            : ""}
                        </div>
                      </div>
                    </div>

                    <div className="row" style={{ gap: 4 }}>
                      {entry.kind === "activity" && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          onClick={() => onEditActivity(entry.raw)}
                          aria-label="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        onClick={() =>
                          entry.kind === "gym"
                            ? onDeleteSession(entry.raw)
                            : onDeleteActivity(entry.raw)
                        }
                        aria-label="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {entry.kind === "gym" ? (
                    <div className="row-wrap">
                      <span className="badge badge-accent mono">
                        {entry.raw.working_sets ?? entry.raw.total_sets}{" "}
                        {(entry.raw.working_sets ?? entry.raw.total_sets) === 1
                          ? "working set"
                          : "working sets"}
                      </span>
                      <span className="badge mono">
                        {Number(
                          entry.raw.total_volume_kg || 0,
                        ).toLocaleString()}{" "}
                        kg
                      </span>
                    </div>
                  ) : (
                    <div className="row-wrap">
                      {entry.raw.distance_km != null && (
                        <span className="badge badge-teal mono">
                          {entry.raw.distance_km} km
                        </span>
                      )}
                      {entry.raw.elevation_gain_m != null && (
                        <span className="badge badge-teal mono">
                          +{entry.raw.elevation_gain_m} m elev
                        </span>
                      )}
                      {entry.raw.avg_hr != null && (
                        <span className="badge mono">
                          Avg {entry.raw.avg_hr} bpm
                        </span>
                      )}
                      {entry.raw.peak_hr != null && (
                        <span className="badge mono">
                          Peak {entry.raw.peak_hr} bpm
                        </span>
                      )}
                      {entry.raw.calories != null && (
                        <span className="badge mono">
                          {Number(entry.raw.calories).toLocaleString()} kcal
                        </span>
                      )}
                      {entry.raw.metadata?.result && (
                        <span
                          className={`badge ${entry.raw.metadata.result === "win" ? "badge-success" : ""}`}
                        >
                          {entry.raw.metadata.result.toUpperCase()}
                        </span>
                      )}
                      {entry.raw.metadata?.score && (
                        <span className="badge mono">
                          {entry.raw.metadata.score}
                        </span>
                      )}
                    </div>
                  )}

                  {svgRoute && (
                    <div
                      style={{
                        borderRadius: 10,
                        background: "rgba(20,184,166,0.06)",
                        border: "1px solid rgba(20,184,166,0.2)",
                        padding: 8,
                      }}
                    >
                      <svg
                        viewBox="0 0 220 72"
                        style={{ width: "100%", height: 72, display: "block" }}
                      >
                        <polyline
                          points={svgRoute}
                          fill="none"
                          stroke="#14b8a6"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  )}

                  {entry.raw.notes && (
                    <p className="tiny secondary">{entry.raw.notes}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── BODY COMPOSITION ────────────────────────────────────────────── */}
      {subTab === "body" && (
        <div className="stack">
          <div className="card stack-sm">
            <div className="row-between" style={{ flexWrap: "wrap" }}>
              <h3>{metricMeta.label} Trend</h3>
              <div className="row-wrap">
                {[
                  "body_fat_pct",
                  "skeletal_muscle_kg",
                  "weight_kg",
                  "visceral_fat",
                ].map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`chip ${scanMetric === k ? "active" : ""}`}
                    onClick={() => setScanMetric(k)}
                  >
                    {k === "body_fat_pct"
                      ? "BF%"
                      : k === "skeletal_muscle_kg"
                        ? "Muscle"
                        : k === "weight_kg"
                          ? "Weight"
                          : "Visceral"}
                  </button>
                ))}
              </div>
            </div>

            <SmoothTrendChart
              data={scanPoints}
              unit={metricMeta.unit}
              color={metricMeta.color}
              emptyText="Log a body scan to plot this trend."
            />
            {scanPoints.length === 1 && (
              <div className="tiny muted" style={{ textAlign: "center" }}>
                Baseline recorded — log your next check-in to unlock the trend
                line &amp; delta.
              </div>
            )}
          </div>

          {segmentalScan && (
            <div className="card stack-sm">
              <div className="row-between">
                <div>
                  <h3>Interactive Segmental Map</h3>
                  <div className="tiny muted">
                    Tap any zone to inspect muscle vs. fat balance
                  </div>
                </div>
                <span className="tiny muted mono">
                  {new Date(segmentalScan.measured_at).toLocaleDateString()}
                </span>
              </div>
              <BodySilhouette segmental={segmentalScan.segmental} />
            </div>
          )}

          <div className="card stack-sm">
            <div className="row-between">
              <h3>Scan &amp; Weigh-in History</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenBodyScan("weigh_in")}
              >
                <Plus size={14} /> Add
              </button>
            </div>
            {bodyScans.length === 0 ? (
              <div className="empty-state">
                <p className="small muted">No scans recorded yet.</p>
              </div>
            ) : (
              bodyScans.map((s) => (
                <div
                  key={s.id}
                  className="list-item"
                  style={{ flexWrap: "wrap" }}
                >
                  <div>
                    <div className="small" style={{ fontWeight: 700 }}>
                      <span className="mono">{s.weight_kg} kg</span>
                      {s.body_fat_pct != null && (
                        <span className="muted"> • {s.body_fat_pct}% BF</span>
                      )}
                      {s.skeletal_muscle_kg != null && (
                        <span className="muted">
                          {" "}
                          • {s.skeletal_muscle_kg} kg SMM
                        </span>
                      )}
                    </div>
                    <div className="tiny muted">
                      {new Date(s.measured_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                      {s.visceral_fat != null
                        ? ` • Visceral ${s.visceral_fat}`
                        : ""}
                      {s.bmr_kcal != null ? ` • BMR ${s.bmr_kcal}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon-sm"
                    onClick={() => onDeleteBodyScan(s)}
                    aria-label="Delete scan"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === "recovery" && <RecoveryPanel signals={signals} />}

      {/* ── ANALYTICS ───────────────────────────────────────────────────── */}
      {subTab === "analytics" && (
        <div className="stack">
          <div className="card">
            <div className="card-header">
              <div>
                <h3>8-Week Hybrid Consistency</h3>
                <div className="tiny muted">
                  Emerald = hit weekly goal • walks and very short rides
                  don&apos;t count
                </div>
              </div>
              {consistency.scorePct != null && (
                <span
                  className={`badge mono ${consistency.scorePct >= 70 ? "badge-success" : consistency.scorePct >= 35 ? "badge-accent" : ""}`}
                >
                  {consistency.scorePct}% hit rate
                </span>
              )}
            </div>
            <ConsistencyBarChart data={consistency.history} />
          </div>

          <div className="card stack-sm">
            <h3>Muscle Volume Split (Working Sets)</h3>
            {muscleRows.length === 0 ? (
              <div className="empty-state">
                <p className="small muted">
                  Complete strength sessions to see real muscle-group volume
                  distribution.
                </p>
              </div>
            ) : (
              muscleRows.map((m) => (
                <div key={m.name} className="stack-sm" style={{ gap: 5 }}>
                  <div className="row-between small">
                    <span style={{ fontWeight: 600 }}>{m.name}</span>
                    <span className="mono muted">
                      {m.pct}% ({m.vol.toLocaleString()} kg)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${m.pct}%`,
                        background: "var(--accent)",
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
