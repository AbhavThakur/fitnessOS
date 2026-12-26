import React, { useState } from "react";
import { Plus, Trash2, Scale } from "lucide-react";
import { getActivityMeta, BUILT_IN_ACTIVITY_TYPES } from "../data/defaults";
import {
  formatDuration,
  groupEntriesByWeek,
  weeklyMinutesBySport,
} from "../lib/metrics";
import { computeConsistencyScore } from "../lib/coach";
import {
  SmoothTrendChart,
  ConsistencyBarChart,
  WeeklySportChart,
} from "./Charts";
import { ActivityCalendar } from "./ActivityCalendar";
import { SessionRow } from "./SessionRow";
import { BodySilhouette } from "./BodySilhouette";
import { RecoveryPanel } from "./RecoveryPanel";

export function ProgressView({
  initialTab,
  profile,
  workoutSessions,
  workoutSets,
  activities,
  bodyScans,
  signals,
  telemetry,
  onOpenActivityLog,
  onOpenDetail,
  onOpenBodyScan,
  onDeleteBodyScan,
}) {
  const [subTab, setSubTab] = useState(initialTab);
  const [filterType, setFilterType] = useState("all");
  const [selectedDay, setSelectedDay] = useState(null);
  const [weeksShown, setWeeksShown] = useState(4);
  const weekStartsOn = profile?.week_starts_on || "monday";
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

  const visibleEntries = allEntries.filter(
    (e) =>
      (filterType === "all" || e.type === filterType) &&
      (!selectedDay || new Date(e.started_at).toDateString() === selectedDay),
  );
  const weekGroups = groupEntriesByWeek(visibleEntries, {
    weekStartsOn,
    foldMinor: filterType === "all",
  });
  const sportWeeks = weeklyMinutesBySport(allEntries, { weekStartsOn });
  const sportSeries = sportWeeks.types.map((key) => {
    const { label, color } = getActivityMeta(key, customTypes);
    return { key, label, color };
  });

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
        <div className="stack">
          <ActivityCalendar
            entries={allEntries}
            customTypes={customTypes}
            weekStartsOn={weekStartsOn}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />

          <div className="quick-row">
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
            <>
              {weekGroups.slice(0, weeksShown).map((week) => (
                <section key={week.key} className="stack-sm">
                  <div className="row-between week-heading">
                    <h3>{week.label}</h3>
                    {week.main.length > 0 && (
                      <span className="tiny muted">
                        {week.main.length}{" "}
                        {week.main.length === 1 ? "session" : "sessions"} •{" "}
                        {formatDuration(week.minutes * 60)}
                      </span>
                    )}
                  </div>
                  {week.main.map((entry) => (
                    <SessionRow
                      key={entry.id}
                      entry={entry}
                      customTypes={customTypes}
                      onOpen={onOpenDetail}
                    />
                  ))}
                  {week.minor.length > 0 && (
                    <details className="minor-entries">
                      <summary>
                        {week.minor.length} short{" "}
                        {week.minor.length === 1
                          ? "walk or ride"
                          : "walks and rides"}
                      </summary>
                      <div className="stack-sm">
                        {week.minor.map((entry) => (
                          <SessionRow
                            key={entry.id}
                            entry={entry}
                            customTypes={customTypes}
                            onOpen={onOpenDetail}
                          />
                        ))}
                      </div>
                    </details>
                  )}
                </section>
              ))}
              {weekGroups.length > weeksShown && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setWeeksShown(weeksShown + 8)}
                >
                  Show older weeks
                </button>
              )}
            </>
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

      {subTab === "recovery" && (
        <RecoveryPanel signals={signals} telemetry={telemetry} />
      )}

      {/* ── ANALYTICS ───────────────────────────────────────────────────── */}
      {subTab === "analytics" && (
        <div className="stack">
          {sportSeries.length > 0 && (
            <div className="card stack-sm">
              <div>
                <h3>Training time by sport</h3>
                <div className="tiny muted">Hours per week, last 8 weeks</div>
              </div>
              <WeeklySportChart rows={sportWeeks.rows} series={sportSeries} />
              <div className="row-wrap tiny muted" style={{ gap: 12 }}>
                {sportSeries.map((s) => (
                  <span key={s.key} className="row" style={{ gap: 5 }}>
                    <span
                      className="legend-dot"
                      style={{ background: s.color }}
                    />
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
          )}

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
