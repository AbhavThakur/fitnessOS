import React, { lazy, Suspense, useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Plus,
  Scale,
  AlertTriangle,
  Sparkles,
  Check,
  ArrowUpRight,
} from "lucide-react";
import {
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
  buildWeeklyReview,
  computeTodayPlan,
  DAILY_HABITS,
  todayIsoKey,
} from "../lib/coach";
import { buildRecap } from "../lib/recap";
import { COACH_QUESTIONS } from "../lib/coachChat";
import { HeroRings } from "./HeroRings";
import { BodySignals } from "./BodySignals";
import { WeekCard } from "./WeekCard";
import { SessionRow } from "./SessionRow";

const RecapStory = lazy(() =>
  import("./RecapStory").then((m) => ({ default: m.RecapStory })),
);
const CoachSheet = lazy(() =>
  import("./CoachSheet").then((m) => ({ default: m.CoachSheet })),
);

export function TodayView({
  profile,
  routines,
  workoutSessions,
  workoutSets,
  activities: allActivities,
  bodyScans,
  goals,
  telemetry,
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
  onOpenDetail,
  onNavigate,
  onToast,
}) {
  const unit = profile?.weight_unit || "kg";
  const [openRecap, setOpenRecap] = useState(null);
  const [coach, setCoach] = useState(null);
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
  const review = buildWeeklyReview({
    workoutSessions,
    activities,
    telemetry,
    gymTarget: Number(
      gymGoal?.target_value || profile?.preferred_gym_days || 3,
    ),
    weekStartsOn: profile?.week_starts_on || "monday",
  });

  const todayKey = todayIsoKey();
  const todayHabits = profile?.daily_habits?.[todayKey] || {};

  const recaps = ["week", "month"]
    .map((period) => ({
      period,
      recap: buildRecap({
        period,
        workoutSessions,
        activities,
        telemetry,
        customTypes,
        gymTarget: Number(
          gymGoal?.target_value || profile?.preferred_gym_days || 3,
        ),
        weekStartsOn: profile?.week_starts_on || "monday",
      }),
    }))
    .filter((r) => r.recap);
  const coachContext = {
    profile,
    plan,
    signals,
    telemetry,
    workoutSessions,
    activities,
    bodyScans,
    goals: goals || [],
    goalContext: {
      weekSummary,
      monthSummary,
      latestBodyScan: latestScan,
      exerciseRecords,
    },
    exerciseRecords,
  };

  // Combined recent feed (all activity types)
  const feed = [
    ...workoutSessions.map((w) => ({
      id: w.id,
      kind: "gym",
      title: w.title,
      started_at: w.started_at,
      duration_sec: w.duration_sec,
      raw: w,
    })),
    ...activities.map((a) => ({
      id: a.id,
      kind: "activity",
      title: a.title,
      started_at: a.started_at,
      duration_sec: a.duration_sec,
      raw: a,
    })),
  ].sort((a, b) => new Date(b.started_at) - new Date(a.started_at));

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-inner">
          <div className="row-between" style={{ alignItems: "flex-start" }}>
            <div>
              <div className="hero-date">
                {new Date().toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </div>
              <div className="hero-name">
                Hey, {profile?.display_name || "Athlete"}
              </div>
            </div>
            <span className="hero-pill">{readiness.label}</span>
          </div>

          <motion.div
            className="hero-main"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="hero-title">{plan.title}</h1>
            {heroRings.length > 0 && (
              <HeroRings
                rings={heroRings}
                size={116}
                centerValue={`${overallWeekPct}%`}
                centerLabel="of goals"
                auraColor="#fff"
              />
            )}
          </motion.div>
          <p className="hero-text">{plan.detail}</p>
          {plan.reasons.length > 0 && (
            <ul className="hero-reasons" aria-label="Why this suggestion">
              {plan.reasons.map((s) => (
                <li key={s.key}>{s.text}</li>
              ))}
            </ul>
          )}

          <div className="hero-goals">
            <span>
              <strong>
                {weekSummary.counts.gym || 0}/
                {gymGoal?.target_value || profile?.preferred_gym_days || 3}
              </strong>
              Gym
            </span>
            {badmintonGoal && (
              <span>
                <strong>
                  {weekSummary.counts.badminton || 0}/
                  {badmintonGoal.target_value}
                </strong>
                Badminton
              </span>
            )}
            {trekGoal && (
              <span>
                <strong>
                  {monthSummary.counts.trekking || 0}/{trekGoal.target_value}
                </strong>
                Trek this month
              </span>
            )}
          </div>
        </div>
      </section>

      {recaps.length > 0 && (
        <div className="tile-grid">
          {recaps.map(({ period, recap }) => (
            <button
              key={period}
              type="button"
              className={`recap-tile tone-${period}`}
              onClick={() => setOpenRecap({ period, recap })}
            >
              <span className="row-between">
                <span className="small">{recap.title}</span>
                <ArrowUpRight size={18} />
              </span>
              <span className="recap-value">{recap.slides[0].value}</span>
              <span className="small">{recap.slides[1].value} active</span>
            </button>
          ))}
        </div>
      )}

      <section className="coach-card">
        <div className="row">
          <span className="coach-orb" aria-hidden="true">
            <Sparkles size={18} />
          </span>
          <div>
            <h3>Ask your coach</h3>
            <div className="tiny muted">
              Simple answers from your own numbers
            </div>
          </div>
        </div>
        <div className="quick-row">
          {COACH_QUESTIONS.map((q) => (
            <button
              key={q.key}
              type="button"
              className="chip"
              onClick={() => setCoach({ question: q })}
            >
              {q.label}
            </button>
          ))}
        </div>
      </section>

      <div className="quick-row">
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

      <div>
        {/* Next Workout Launch + Consistency Score */}
        <motion.div
          className="card gym-card"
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
              <span className="eyebrow" style={{ color: "#fff" }}>
                {hasActiveDraft
                  ? "Workout Live"
                  : plan.kind === "workout"
                    ? "Up Next"
                    : "Your next gym session"}
              </span>
              <span className="hero-pill">
                {consistency.scorePct != null
                  ? `${consistency.scorePct}% of weeks on target`
                  : "New"}
              </span>
            </div>
            <h2 style={{ marginTop: 8, fontSize: "1.65rem" }}>
              {hasActiveDraft
                ? "Resume Active Session"
                : nextRoutine?.title || "Freestyle Workout"}
            </h2>
            <p className="small" style={{ marginTop: 4 }}>
              {hasActiveDraft
                ? "Sets are safely autosaved locally."
                : nextRoutine
                  ? `${nextRoutine.subtitle || ""} • ${nextRoutine.exercises?.length || 0} lifts`
                  : "Build a split in Train or start freestyle."}
            </p>
          </div>

          <button
            type="button"
            className="story-next"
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

      <div className="bento-split">
        <BodySignals signals={signals} onNavigate={onNavigate} />
        <WeekCard
          weekGrid={weekGrid}
          review={review}
          customTypes={customTypes}
        />
      </div>

      <section className="stack-sm">
        <div className="row-between week-heading">
          <h3>Recent sessions</h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onOpenActivityLog("badminton")}
          >
            <Plus size={14} /> Log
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
          feed
            .slice(0, 4)
            .map((item) => (
              <SessionRow
                key={item.id}
                entry={item}
                customTypes={customTypes}
                onOpen={onOpenDetail}
              />
            ))
        )}
        {feed.length > 4 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate("progress")}
          >
            See all sessions
          </button>
        )}
      </section>

      {/* 1-Tap Daily Habits (No tedious macro logging!) */}
      <div className="card card-tight stack-sm">
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div>
            <h3>Daily basics</h3>
            <div className="tiny muted">
              {recomp.nutrition
                ? `Eat ${recomp.nutrition.proteinMinG}–${recomp.nutrition.proteinMaxG} g protein and about ${recomp.nutrition.recompKcalLow.toLocaleString()}–${recomp.nutrition.recompKcalHigh.toLocaleString()} kcal`
                : "Three small habits that protect muscle and recovery."}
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

      <div>
        <div className="card card-tight stack-sm">
          <div className="row-between">
            <div>
              <h3>Your body</h3>
              <div className="small secondary" style={{ marginTop: 2 }}>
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
              <div className="tile-grid">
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
                  label="Muscle"
                  value={
                    latestScan.skeletal_muscle_kg != null
                      ? `${latestScan.skeletal_muscle_kg} kg`
                      : "—"
                  }
                  delta={deltas?.skeletal_muscle_kg}
                  suffix=" kg"
                />
                <MetricTile
                  label="Belly fat level"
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
      </div>

      <Suspense fallback={null}>
        {openRecap && (
          <RecapStory
            recap={openRecap.recap}
            tone={openRecap.period}
            onToast={onToast}
            onClose={() => setOpenRecap(null)}
          />
        )}
        {coach && (
          <CoachSheet
            context={coachContext}
            firstQuestion={coach.question}
            onToast={onToast}
            onClose={() => setCoach(null)}
          />
        )}
      </Suspense>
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
