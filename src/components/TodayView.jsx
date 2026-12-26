import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Plus,
  Scale,
  Trash2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ArrowRight,
  Watch,
  AlertTriangle,
  Sparkles,
  Check,
  Share2,
} from "lucide-react";
import { getActivityMeta, SIGNAL_COLORS } from "../data/defaults";
import {
  formatDuration,
  formatWeight,
  pickNextRoutine,
  evaluateGoal,
  computeBodyCompDeltas,
  buildWeekActivityGrid,
  isTrainingActivity,
} from "../lib/metrics";
import {
  computeConsistencyScore,
  evaluateBusyWeekPlan,
  detectDeloadSignal,
  computeRecompCoach,
  buildMonthlyWrapped,
  computeTodayPlan,
  DAILY_HABITS,
  todayIsoKey,
} from "../lib/coach";
import { HeroRings } from "./HeroRings";

export function TodayView({
  profile,
  routines,
  workoutSessions,
  workoutSets,
  activities: allActivities,
  bodyScans,
  goals,
  latestTelemetry,
  signals,
  weekSummary,
  monthSummary,
  exerciseRecords,
  readiness,
  hasActiveDraft,
  onStartWorkout,
  onResumeWorkout,
  onToggleHabit,
  onOpenActivityLog,
  onOpenBodyScan,
  onEditActivity,
  onDeleteSession,
  onDeleteActivity,
  onNavigate,
  onToast,
}) {
  const [expandedId, setExpandedId] = useState(null);
  const unit = profile?.weight_unit || "kg";
  const customTypes = profile?.custom_activity_types || [];
  const activities = allActivities.filter(isTrainingActivity);

  const nextRoutine = pickNextRoutine(routines, workoutSessions);
  const { latest: latestScan, deltas } = computeBodyCompDeltas(bodyScans);
  const weekGrid = buildWeekActivityGrid({
    workoutSessions,
    activities,
    weekStartsOn: profile?.week_starts_on || "monday",
  });

  const gymGoal = (goals || []).find(
    (g) => g.activity_type === "gym" && g.status === "active",
  );
  const badmintonGoal = (goals || []).find(
    (g) => g.activity_type === "badminton" && g.status === "active",
  );
  const trekGoal = (goals || []).find(
    (g) => g.activity_type === "trekking" && g.status === "active",
  );
  const bfGoal = (goals || []).find(
    (g) => g.metric === "body_fat_pct" && g.status === "active",
  );

  const gymPct = gymGoal
    ? evaluateGoal(gymGoal, {
        weekSummary,
        monthSummary,
        latestBodyScan: latestScan,
        exerciseRecords,
      }).pct
    : 0;
  const badPct = badmintonGoal
    ? evaluateGoal(badmintonGoal, {
        weekSummary,
        monthSummary,
        latestBodyScan: latestScan,
        exerciseRecords,
      }).pct
    : 0;
  const trekPct = trekGoal
    ? evaluateGoal(trekGoal, {
        weekSummary,
        monthSummary,
        latestBodyScan: latestScan,
        exerciseRecords,
      }).pct
    : 0;

  const heroRings = [
    gymGoal && {
      label: "Gym",
      pct: gymPct,
      color: "#ffb82e",
      colorEnd: "#ff8f1f",
    },
    badmintonGoal && {
      label: "Court",
      pct: badPct,
      color: "#10f58c",
      colorEnd: "#00c853",
    },
    trekGoal && {
      label: "Trek",
      pct: trekPct,
      color: "#2dd4bf",
      colorEnd: "#38bdf8",
    },
  ].filter(Boolean);
  const overallWeekPct =
    heroRings.length > 0
      ? Math.round(
          heroRings.reduce((sum, r) => sum + r.pct, 0) / heroRings.length,
        )
      : 0;

  const consistency = computeConsistencyScore({
    workoutSessions,
    activities,
    weeklyTarget: Number(profile?.preferred_gym_days) || 3,
    weekStartsOn: profile?.week_starts_on || "monday",
  });
  const busyWeek = evaluateBusyWeekPlan({
    weekSummary,
    gymGoalTarget: Number(
      gymGoal?.target_value || profile?.preferred_gym_days || 3,
    ),
    routines,
  });
  const plan = computeTodayPlan({
    readiness,
    signals,
    goals: goals || [],
    weekSummary,
    monthSummary,
    nextRoutine,
    trainedToday: weekGrid.some((d) => d.isToday && d.count > 0),
  });
  const deload = detectDeloadSignal(workoutSets);
  const recomp = computeRecompCoach({
    scans: bodyScans,
    exerciseRecords,
    targetBfPct: Number(bfGoal?.target_value) || 17.5,
  });
  const wrapped = buildMonthlyWrapped({
    workoutSessions,
    activities,
    exerciseRecords,
  });

  const todayKey = todayIsoKey();
  const todayHabits = profile?.daily_habits?.[todayKey] || {};

  const handleShareWrapped = async () => {
    const text = `${wrapped.monthLabel} — ${wrapped.totalSessions} sessions (${wrapped.gymCount} gym, ${wrapped.badmintonCount} badminton, ${wrapped.trekCount} trek${wrapped.totalElevM ? `, +${wrapped.totalElevM}m` : ""}), ${wrapped.totalMinutes} active min${wrapped.topLift ? `, Top 1RM: ${wrapped.topLift.name} ${wrapped.topLift.est1RM} kg` : ""}. Tracked in fitnessOS.`;
    try {
      await navigator.clipboard.writeText(text);
      onToast?.("Monthly summary copied!", "success");
    } catch {
      onToast?.("Could not copy summary.", "error");
    }
  };

  // Combined recent feed (all activity types)
  const feed = [
    ...workoutSessions.map((w) => ({
      id: w.id,
      kind: "gym",
      title: w.title,
      started_at: w.started_at,
      duration_sec: w.duration_sec,
      meta: getActivityMeta("gym", customTypes),
      sub: `${w.working_sets ?? w.total_sets} ${(w.working_sets ?? w.total_sets) === 1 ? "set" : "sets"} • ${Number(w.total_volume_kg || 0).toLocaleString()} kg`,
      raw: w,
    })),
    ...activities.map((a) => {
      const m = getActivityMeta(a.activity_type, customTypes);
      const bits = [];
      if (a.distance_km) bits.push(`${a.distance_km} km`);
      if (a.elevation_gain_m) bits.push(`+${a.elevation_gain_m} m`);
      if (a.avg_hr) bits.push(`${a.avg_hr} bpm`);
      if (a.metadata?.score) bits.push(`Score ${a.metadata.score}`);
      return {
        id: a.id,
        kind: "activity",
        title: a.title,
        started_at: a.started_at,
        duration_sec: a.duration_sec,
        meta: m,
        sub: bits.join(" • "),
        raw: a,
      };
    }),
  ].sort((a, b) => new Date(b.started_at) - new Date(a.started_at));

  return (
    <div className="stack">
      {/* Header Row */}
      <div
        className="row-between"
        style={{ flexWrap: "wrap", alignItems: "flex-end" }}
      >
        <div>
          <div className="row" style={{ gap: 8 }}>
            <span className="eyebrow">
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </span>
            <span
              className="badge"
              style={{
                background: `${readiness.accentHex}1f`,
                color: readiness.accentHex,
                border: `1px solid ${readiness.accentHex}44`,
              }}
            >
              {readiness.label}
            </span>
          </div>
          <h1 style={{ marginTop: 6 }}>
            Hey, {profile?.display_name || "Athlete"}
          </h1>
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenActivityLog("badminton")}
          >
            + Badminton
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenActivityLog("trekking")}
          >
            + Trek
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenBodyScan("weigh_in")}
          >
            <Scale size={14} /> Weigh-in
          </button>
        </div>
      </div>

      {/* ── ASYMMETRIC BENTO HERO (Oura/Bevel × WHOOP) ───────────────────── */}
      <div className="bento-hero">
        <motion.div
          className="card card-hero"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: 200 }} className="stack-sm">
            <div className="eyebrow" style={{ color: readiness.accentHex }}>
              What to do today
            </div>
            <h2 style={{ fontSize: "1.5rem" }}>{plan.title}</h2>
            <p
              className="small secondary"
              style={{ maxWidth: 390, lineHeight: 1.55 }}
            >
              {plan.detail}
            </p>
            {plan.reasons.length > 0 && (
              <ul
                className="tiny secondary"
                aria-label="Why this suggestion"
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  lineHeight: 1.7,
                }}
              >
                {plan.reasons.map((s) => (
                  <li key={s.key} className="row" style={{ gap: 8 }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        flexShrink: 0,
                        background: SIGNAL_COLORS[s.status],
                      }}
                    />
                    {s.text}
                  </li>
                ))}
              </ul>
            )}
            <div className="row-wrap" style={{ marginTop: 6 }}>
              <span className="badge mono" style={{ color: "#ffb82e" }}>
                Gym {weekSummary.counts.gym || 0}/
                {gymGoal?.target_value || profile?.preferred_gym_days || 3}
              </span>
              {badmintonGoal && (
                <span className="badge mono" style={{ color: "#10f58c" }}>
                  Court {weekSummary.counts.badminton || 0}/
                  {badmintonGoal.target_value}
                </span>
              )}
              {trekGoal && (
                <span className="badge mono" style={{ color: "#2dd4bf" }}>
                  Trek {monthSummary.counts.trekking || 0}/
                  {trekGoal.target_value}/mo
                </span>
              )}
            </div>
          </div>

          <div className="hero-rings-wrap">
            <HeroRings
              rings={heroRings}
              size={156}
              centerValue={`${overallWeekPct}%`}
              centerLabel="TARGETS"
              auraColor={readiness.accentHex}
            />
          </div>
        </motion.div>

        {/* Next Workout Launch + Consistency Score */}
        <motion.div
          className="card card-accent"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06 }}
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div>
            <div className="row-between">
              <span className="eyebrow" style={{ color: "var(--accent)" }}>
                {hasActiveDraft
                  ? "Workout Live"
                  : plan.kind === "workout"
                    ? "Up Next"
                    : "Your next gym session"}
              </span>
              <span
                className={`badge mono ${consistency.scorePct >= 70 ? "badge-success" : consistency.scorePct >= 35 ? "badge-accent" : ""}`}
              >
                {consistency.scorePct != null
                  ? `${consistency.scorePct}% consistency`
                  : "12w tracker"}
              </span>
            </div>
            <h2 style={{ marginTop: 8, fontSize: "1.65rem" }}>
              {hasActiveDraft
                ? "Resume Active Session"
                : nextRoutine?.title || "Freestyle Workout"}
            </h2>
            <p className="small secondary" style={{ marginTop: 4 }}>
              {hasActiveDraft
                ? "Sets are safely autosaved locally."
                : nextRoutine
                  ? `${nextRoutine.subtitle || ""} • ${nextRoutine.exercises?.length || 0} lifts`
                  : "Build a split in Train or start freestyle."}
            </p>
          </div>

          <button
            type="button"
            className={`btn ${hasActiveDraft || plan.kind === "workout" ? "btn-primary" : "btn-secondary"}`}
            style={{ width: "100%" }}
            onClick={() =>
              hasActiveDraft
                ? onResumeWorkout()
                : onStartWorkout(nextRoutine || null)
            }
          >
            <Play size={16} fill="currentColor" />
            {hasActiveDraft
              ? "Resume Workout"
              : `Start ${nextRoutine?.title || "Workout"}`}
          </button>
        </motion.div>
      </div>

      {/* Adaptive Coach Nudges (Busy-Week Shrinker / Deload Guard) */}
      {((busyWeek && plan.kind === "workout") || deload.needed) && (
        <div className="stack-sm">
          {busyWeek && plan.kind === "workout" && (
            <div className="banner warn">
              <div className="row" style={{ gap: 10, flex: 1, minWidth: 200 }}>
                <Sparkles size={16} style={{ flexShrink: 0 }} />
                <span className="small">{busyWeek.message}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onStartWorkout(busyWeek.suggestedRoutine)}
              >
                Start {busyWeek.suggestedRoutine.title}
              </button>
            </div>
          )}
          {deload.needed && (
            <div className="banner error">
              <div className="row" style={{ gap: 10 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span className="small">{deload.message}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1-Tap Daily Habits (No tedious macro logging!) */}
      <div className="card card-tight stack-sm">
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div>
            <div className="eyebrow">Daily Foundation</div>
            <div className="tiny muted">
              {recomp.nutrition
                ? `Target: ${recomp.nutrition.proteinMinG}–${recomp.nutrition.proteinMaxG}g protein • ~${recomp.nutrition.recompKcalLow.toLocaleString()}–${recomp.nutrition.recompKcalHigh.toLocaleString()} kcal (recomp)`
                : "3 small habits that protect muscle & recovery."}
            </div>
          </div>
          <span className="badge mono">
            {DAILY_HABITS.filter((h) => todayHabits[h.key]).length}/3 today
          </span>
        </div>

        <div className="row-wrap">
          {DAILY_HABITS.map((h) => {
            const done = Boolean(todayHabits[h.key]);
            return (
              <button
                key={h.key}
                type="button"
                className={`habit-pill ${done ? "done" : ""}`}
                onClick={() => onToggleHabit(todayKey, h.key, !done)}
              >
                <span>{done ? <Check size={15} /> : h.emoji}</span>
                <span>{h.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── BENTO ROW: Recomp Scorecard + Week Strip ─────────────────────── */}
      <div className="bento-split">
        <div className="card card-tight stack-sm">
          <div className="row-between">
            <div>
              <div className="eyebrow">Recomp Scorecard</div>
              <div className="small" style={{ fontWeight: 700, marginTop: 2 }}>
                {recomp.headline}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenBodyScan("full_scan")}
            >
              + Scan
            </button>
          </div>

          {!latestScan ? (
            <p className="small muted">
              Log a weigh-in or BodyAnalyse scan to unlock protein targets &amp;
              trends.
            </p>
          ) : (
            <>
              <div className="grid-2" style={{ gap: 10 }}>
                <MetricTile
                  label="Weight"
                  value={formatWeight(latestScan.weight_kg, unit)}
                  delta={deltas?.weight_kg}
                  suffix=" kg"
                  lowerBetter
                />
                <MetricTile
                  label="Body Fat"
                  value={
                    latestScan.body_fat_pct != null
                      ? `${latestScan.body_fat_pct}%`
                      : "—"
                  }
                  delta={deltas?.body_fat_pct}
                  suffix="%"
                  lowerBetter
                />
                <MetricTile
                  label="Muscle (SMM)"
                  value={
                    latestScan.skeletal_muscle_kg != null
                      ? `${latestScan.skeletal_muscle_kg} kg`
                      : "—"
                  }
                  delta={deltas?.skeletal_muscle_kg}
                  suffix=" kg"
                />
                <MetricTile
                  label="Visceral Fat"
                  value={latestScan.visceral_fat ?? "—"}
                  delta={deltas?.visceral_fat}
                  suffix=""
                  lowerBetter
                />
              </div>
              <p className="tiny secondary" style={{ lineHeight: 1.5 }}>
                {recomp.summary}
                {recomp.projectedDate
                  ? ` At this pace, ${bfGoal?.target_value || 17.5}% BF projected around ${recomp.projectedDate}.`
                  : ""}
              </p>
            </>
          )}
        </div>

        <div className="stack" style={{ gap: 14 }}>
          {/* Week Activity Dots */}
          <div className="card card-tight stack-sm">
            <div className="row-between">
              <div className="eyebrow">This Week</div>
              <span className="badge badge-accent mono">
                {weekSummary.totalSessions}{" "}
                {weekSummary.totalSessions === 1 ? "workout" : "workouts"}
              </span>
            </div>
            <div className="week-grid">
              {weekGrid.map((d) => (
                <div
                  key={d.iso}
                  className={`week-day ${d.isToday ? "today" : ""}`}
                >
                  <span className="tiny muted">{d.dayLabel}</span>
                  <span
                    className="mono small"
                    style={{
                      fontWeight: 700,
                      color: d.count > 0 ? "var(--text)" : "var(--text-muted)",
                    }}
                  >
                    {d.dayNum}
                  </span>
                  <div className="row" style={{ gap: 3, minHeight: 14 }}>
                    {d.types.length === 0 ? (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: "rgba(255,255,255,0.1)",
                        }}
                      />
                    ) : (
                      d.types.slice(0, 3).map((t) => {
                        const m = getActivityMeta(t, customTypes);
                        return (
                          <span
                            key={t}
                            title={m.label}
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              background: m.color,
                            }}
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Amazfit / Intervals.icu Wellness Tile */}
          <div className="card card-tight stack-sm">
            <div className="row-between">
              <div className="row" style={{ gap: 9 }}>
                <div className="icon-tile" style={{ width: 34, height: 34 }}>
                  <Watch size={16} color="var(--teal)" />
                </div>
                <div>
                  <div className="small" style={{ fontWeight: 700 }}>
                    How your body is doing
                  </div>
                  <div className="tiny muted">
                    {latestTelemetry
                      ? "Compared with your own normal"
                      : "Link Intervals.icu in Settings"}
                  </div>
                </div>
              </div>
              {latestTelemetry?.battery_pct != null && (
                <span className="badge badge-success mono">
                  {latestTelemetry.battery_pct}%
                </span>
              )}
            </div>

            {latestTelemetry ? (
              <>
                <div className="grid-2" style={{ gap: 8 }}>
                  {signals.map((s) => (
                    <div
                      key={s.key}
                      className="stat-box"
                      style={{ padding: "9px 10px" }}
                    >
                      <div className="tiny muted">{s.label}</div>
                      <div
                        className="mono small"
                        style={{
                          fontWeight: 700,
                          marginTop: 2,
                          color: SIGNAL_COLORS[s.status],
                        }}
                      >
                        {s.value}
                      </div>
                      <div className="tiny muted">
                        {s.normal
                          ? `Normal ${s.normal}`
                          : "Learning your normal"}
                        {s.isToday ? "" : " • yesterday"}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ alignSelf: "flex-start" }}
                  onClick={() => onNavigate("progress")}
                >
                  See trends in Progress <ArrowRight size={13} />
                </button>
              </>
            ) : (
              <div className="row-between">
                <span className="tiny secondary">
                  Pulls sleep, HRV, RHR &amp; workouts free via Intervals.icu.
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onNavigate("goals")}
                >
                  Setup <ArrowRight size={13} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Wrapped Snapshot */}
      <div
        className="card card-tight"
        style={{
          background:
            "linear-gradient(135deg, rgba(45,212,191,0.09), rgba(16,19,27,0.92) 60%)",
          borderColor: "rgba(45,212,191,0.28)",
        }}
      >
        <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
          <div>
            <div className="eyebrow" style={{ color: "var(--teal)" }}>
              {wrapped.monthLabel} Snapshot
            </div>
            <div className="small secondary" style={{ marginTop: 4 }}>
              <span
                className="mono"
                style={{ color: "var(--text)", fontWeight: 700 }}
              >
                {wrapped.gymCount}
              </span>{" "}
              gym •{" "}
              <span
                className="mono"
                style={{ color: "var(--text)", fontWeight: 700 }}
              >
                {wrapped.badmintonCount}
              </span>{" "}
              badminton •{" "}
              <span
                className="mono"
                style={{ color: "var(--text)", fontWeight: 700 }}
              >
                {wrapped.trekCount}
              </span>{" "}
              trek
              {wrapped.totalElevM > 0
                ? ` (+${wrapped.totalElevM}m)`
                : ""} •{" "}
              <span
                className="mono"
                style={{ color: "var(--text)", fontWeight: 700 }}
              >
                {wrapped.totalMinutes}
              </span>{" "}
              active min
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleShareWrapped}
          >
            <Share2 size={14} /> Copy Recap
          </button>
        </div>
      </div>

      {/* Recent Activity Feed */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3>Recent Sessions</h3>
            <div className="tiny muted">
              Strength, court, trail &amp; custom activities
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenActivityLog("badminton")}
          >
            <Plus size={14} /> Log Activity
          </button>
        </div>

        {feed.length === 0 ? (
          <div className="empty-state">
            <p className="small muted">
              No sessions logged yet. Start a workout or sync Intervals.icu in
              Goals → Settings.
            </p>
          </div>
        ) : (
          <div className="stack-sm">
            {feed.slice(0, 6).map((item) => {
              const setsForSession =
                item.kind === "gym"
                  ? workoutSets
                      .filter((s) => s.session_id === item.id)
                      .sort(
                        (a, b) =>
                          new Date(a.completed_at) - new Date(b.completed_at),
                      )
                  : [];
              const isOpen = expandedId === item.id;

              return (
                <div
                  key={item.id}
                  className="list-item"
                  style={{
                    flexDirection: "column",
                    alignItems: "stretch",
                    gap: 10,
                  }}
                >
                  <div className="row-between" style={{ flexWrap: "wrap" }}>
                    <div className="row" style={{ minWidth: 0, flex: 1 }}>
                      <div
                        className="icon-tile"
                        style={{
                          background: `${item.meta.color}18`,
                          borderColor: `${item.meta.color}40`,
                        }}
                      >
                        {item.meta.emoji}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          className="small"
                          style={{
                            fontWeight: 700,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.title}
                        </div>
                        <div className="tiny muted">
                          {[item.sub, formatDuration(item.duration_sec)]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      </div>
                    </div>

                    <div className="row" style={{ gap: 4 }}>
                      <span
                        className="tiny muted mono"
                        style={{ marginRight: 4 }}
                      >
                        {new Date(item.started_at).toLocaleDateString(
                          undefined,
                          { month: "short", day: "numeric" },
                        )}
                      </span>
                      {setsForSession.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          onClick={() => setExpandedId(isOpen ? null : item.id)}
                          aria-label="Toggle sets"
                        >
                          {isOpen ? (
                            <ChevronUp size={15} />
                          ) : (
                            <ChevronDown size={15} />
                          )}
                        </button>
                      )}
                      {item.kind === "activity" && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          onClick={() => onEditActivity(item.raw)}
                          aria-label="Edit activity"
                        >
                          <Edit3 size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        onClick={() =>
                          item.kind === "gym"
                            ? onDeleteSession(item.raw)
                            : onDeleteActivity(item.raw)
                        }
                        aria-label="Delete session"
                      >
                        <Trash2 size={14} color="var(--text-muted)" />
                      </button>
                    </div>
                  </div>

                  {isOpen && setsForSession.length > 0 && (
                    <div
                      style={{
                        borderTop: "1px solid var(--border)",
                        paddingTop: 8,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      {setsForSession.map((s) => (
                        <div key={s.id} className="row-between tiny secondary">
                          <span>
                            {s.exercise_name} ·{" "}
                            {s.is_warmup ? "W" : `Set ${s.set_number}`}
                          </span>
                          <span className="mono" style={{ fontWeight: 600 }}>
                            {s.duration_sec
                              ? `${s.duration_sec}s`
                              : `${s.weight_kg} kg × ${s.reps}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricTile({ label, value, delta, suffix, lowerBetter }) {
  const hasDelta = delta != null && delta !== 0;
  const good = hasDelta ? (lowerBetter ? delta < 0 : delta > 0) : null;
  return (
    <div className="stat-box">
      <div className="tiny muted">{label}</div>
      <div className="kpi-num-md" style={{ marginTop: 4 }}>
        {value}
      </div>
      <div
        className="tiny"
        style={{
          color: !hasDelta ? "var(--text-muted)" : good ? "#4ade80" : "#fda4af",
          marginTop: 3,
        }}
      >
        {!hasDelta ? "Baseline" : `${delta > 0 ? "+" : ""}${delta}${suffix}`}
      </div>
    </div>
  );
}
