import React, { useState } from "react";
import { Plus, Trash2, Scale } from "lucide-react";
import { getActivityMeta, BUILT_IN_ACTIVITY_TYPES } from "../data/defaults";
import {
  formatDuration,
  groupEntriesByWeek,
  isTrainingActivity,
  weeklyMinutesBySport,
} from "../lib/metrics";
import { computeConsistencyScore } from "../lib/coach";
import { buildTrend } from "../lib/trends";
import {
  SmoothTrendChart,
  ConsistencyBarChart,
  WeeklySportChart,
} from "./Charts";
import { ActivityCalendar } from "./ActivityCalendar";
import { SessionRow } from "./SessionRow";
import { BodyMap } from "./BodyMap";
import { Athlete } from "./Athlete";
import { RecoveryPanel } from "./RecoveryPanel";
import { PageBanner } from "./PageBanner";
import { ArtDot } from "./Art";
import { Segmented } from "./Segmented";

const SECTIONS = [
  { key: "activities", label: "Activities" },
  { key: "recovery", label: "Recovery" },
  { key: "body", label: "Body" },
  { key: "analytics", label: "Analytics" },
];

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

  const trained = allEntries.filter(
    (e) => e.kind === "gym" || isTrainingActivity(e.raw),
  );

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
    weight_kg: { label: "Weight", unit: "kg" },
    body_fat_pct: { label: "Body fat", unit: "%" },
    skeletal_muscle_kg: { label: "Muscle", unit: "kg" },
    visceral_fat: { label: "Belly fat level", unit: "" },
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

  const banner = {
    activities: {
      place: "trail",
      title: "Progress",
      text:
        trained.length > 0
          ? `${trained.length} sessions and ${formatDuration(trained.reduce((sum, e) => sum + (Number(e.duration_sec) || 0), 0))} of training so far.`
          : "Your first session starts the climb.",
    },
    recovery: {
      place: "camp",
      air: "night",
      title: "Recovery",
      text: "How rested you are, next to your own normal.",
    },
    body: {
      place: "gym",
      title: "Body",
      text:
        scansAsc.length > 0
          ? `Last measured on ${new Date(scansAsc.at(-1).measured_at).toLocaleDateString(undefined, { month: "long", day: "numeric" })}.`
          : "Your first weigh-in starts here.",
    },
    analytics: {
      place: "court",
      air: "evening",
      title: "Analytics",
      text: "Where your training time goes, week by week.",
    },
  }[subTab];

  return (
    <div className="stack">
      <PageBanner key={subTab} {...banner} />

      <div className="page-tools">
        <Segmented
          label="Progress section"
          options={SECTIONS}
          value={subTab}
          onChange={setSubTab}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onOpenBodyScan("full_scan")}
        >
          <Scale size={16} /> Body scan
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onOpenActivityLog("trekking")}
        >
          <Plus size={16} /> Log activity
        </button>
      </div>

      {/* ── ACTIVITIES ──────────────────────────────────────────────────── */}
      {subTab === "activities" && (
        <div className="log-layout">
          <ActivityCalendar
            entries={allEntries}
            customTypes={customTypes}
            weekStartsOn={weekStartsOn}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />

          <div className="stack">
            <div className="quick-row">
              {filterOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`chip ${filterType === opt.key ? "active" : ""}`}
                  onClick={() => setFilterType(opt.key)}
                >
                  {opt.color && <ArtDot name={opt.key} color={opt.color} />}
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
                      <h2>{week.label}</h2>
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
        </div>
      )}

      {/* ── BODY COMPOSITION ────────────────────────────────────────────── */}
      {subTab === "body" && (
        <div className="stack">
          <div className="paint fitness card-stack">
            <div className="row-between" style={{ flexWrap: "wrap" }}>
              <h2>{metricMeta.label}</h2>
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
                      ? "Body fat"
                      : k === "skeletal_muscle_kg"
                        ? "Muscle"
                        : k === "weight_kg"
                          ? "Weight"
                          : "Belly fat"}
                  </button>
                ))}
              </div>
            </div>

            {scanPoints.length === 1 ? (
              <div>
                <div className="trend-value">
                  {scanPoints[0].value}
                  {metricMeta.unit === "%" ? "%" : ` ${metricMeta.unit}`}
                </div>
                <p style={{ marginTop: 8 }}>
                  One measurement, from {scanPoints[0].label}. Add the next one
                  and a line starts here.
                </p>
              </div>
            ) : (
              <SmoothTrendChart
                data={scanPoints}
                unit={metricMeta.unit}
                color="var(--text)"
                emptyText="Log a body scan to start this line."
              />
            )}
          </div>

          {segmentalScan && (
            <div className="card stack-sm">
              <div className="row-between">
                <div>
                  <h2>Body map</h2>
                  <div className="small muted">
                    Tap a part to see its muscle and fat
                  </div>
                </div>
                <span className="small muted">
                  {new Date(segmentalScan.measured_at).toLocaleDateString(
                    undefined,
                    { month: "long", day: "numeric" },
                  )}
                </span>
              </div>
              <BodyMap segmental={segmentalScan.segmental} />
            </div>
          )}

          <div className="card stack-sm">
            <div className="row-between">
              <h2>Your scans and weigh-ins</h2>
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
                        <span className="muted"> {s.body_fat_pct}% fat</span>
                      )}
                      {s.skeletal_muscle_kg != null && (
                        <span className="muted">
                          {" "}
                          {s.skeletal_muscle_kg} kg muscle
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
        <RecoveryPanel
          signals={signals}
          telemetry={telemetry}
          trainingDays={
            buildTrend({
              metric: "training",
              days: 30,
              workoutSessions,
              activities,
            }).points
          }
        />
      )}

      {/* ── ANALYTICS ───────────────────────────────────────────────────── */}
      {subTab === "analytics" && (
        <div className="two-up">
          {sportSeries.length > 0 && (
            <div className="card stack-sm">
              <div>
                <h2>Training time by sport</h2>
                <div className="small muted">Hours a week</div>
              </div>
              <WeeklySportChart rows={sportWeeks.rows} series={sportSeries} />
              <div className="row-wrap small" style={{ gap: 12 }}>
                {sportSeries.map((s) => (
                  <span key={s.key} className="row" style={{ gap: 7 }}>
                    <ArtDot name={s.key} color={s.color} />
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <section className="paint court stack-sm">
            <div>
              <h2>Sessions a week</h2>
              <p>
                {consistency.trackedWeeks > 0
                  ? `You reached ${consistency.history.at(-1).target} sessions in ${consistency.hitWeeks} of ${consistency.trackedWeeks} weeks. Those are the yellow bars.`
                  : "Your weeks show up here once you train."}
              </p>
            </div>
            <ConsistencyBarChart data={consistency.history} />
            <p className="small">Walks and very short rides are not counted.</p>
          </section>

          <section className="paint fitness muscle-panel">
            <div className="muscle-figure">
              <Athlete place="stand" muscles={muscleRows.map((m) => m.name)} />
            </div>
            <div className="card-stack">
              <div>
                <h2>Muscles you train</h2>
                <p>
                  {muscleRows.length > 0
                    ? "Share of all the weight you lifted."
                    : "Log your sets with Start on the Workouts page. The muscles you train light up here, with how much each one lifted."}
                </p>
              </div>
              {muscleRows.map((m) => (
                <div key={m.name} className="meter">
                  <div className="row-between">
                    <span>{m.name}</span>
                    <span>
                      <strong>{m.pct}%</strong> {m.vol.toLocaleString()} kg
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${m.pct}%`,
                        background: "#ffc93c",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
