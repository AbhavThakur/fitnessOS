import React, { lazy, Suspense, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Plus,
  Share2,
  Sparkles,
} from "lucide-react";
import { getActivityMeta } from "../data/defaults";
import {
  pickNextRoutine,
  evaluateGoal,
  computeBodyCompDeltas,
  buildWeekActivityGrid,
  formatDuration,
  isTrainingActivity,
} from "../lib/metrics";
import {
  average,
  evaluateBusyWeekPlan,
  detectDeloadSignal,
  computeRecompCoach,
  buildWeeklyReview,
  computeTodayPlan,
  dailySeries,
  todayIsoKey,
} from "../lib/coach";
import { buildRecap } from "../lib/recap";
import {
  computeScore,
  scoreBand,
  scoreChange,
  scoreHistory,
} from "../lib/score";
import { COACH_QUESTIONS } from "../lib/coachChat";
import {
  airFor,
  buildPins,
  placeForDay,
  placeForPlan,
  recentMuscles,
} from "../lib/scene";
import { AvatarSheet } from "./AvatarSheet";
import { DayScene } from "./DayScene";
import { WeekBoard } from "./WeekBoard";
import { Targets } from "./Targets";
import { DayCard } from "./DayCard";
import { TrendChart } from "./TrendChart";
import { BodyGoalsCard } from "./BodyGoalsCard";
import { SessionRow } from "./SessionRow";

const ShareSheet = lazy(() =>
  import("./ShareSheet").then((m) => ({ default: m.ShareSheet })),
);
const RecapStory = lazy(() =>
  import("./RecapStory").then((m) => ({ default: m.RecapStory })),
);
const CoachSheet = lazy(() =>
  import("./CoachSheet").then((m) => ({ default: m.CoachSheet })),
);

// Two 90-day periods, so the longest range can be compared with the one before
const SCORE_DAYS = 180;
const ACTIVE_MINUTES = 30;
const SLEEP_MINUTES = 420;

const PAST_TITLES = {
  ready: "You were ready to push",
  steady: "A steady day",
  easy: "Your body needed an easier day",
  none: "No score for this day",
};

/** `day` is a date key, or null for today. */
export function Overview({
  onSaveAvatar,
  day,
  onSelectDay,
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
  consistency,
  weekStreak,
  hasActiveDraft,
  onStartWorkout,
  onResumeWorkout,
  onToggleHabit,
  onQuickLog,
  onOpenBodyScan,
  onOpenDetail,
  onEditItem,
  onDeleteItem,
  onNavigate,
  onToast,
}) {
  const [openRecap, setOpenRecap] = useState(null);
  const [isCustomising, setIsCustomising] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [coach, setCoach] = useState(null);
  const customTypes = profile?.custom_activity_types || [];
  const weekStartsOn = profile?.week_starts_on || "monday";
  const shareData = useMemo(
    () => ({
      workoutSessions,
      activities: allActivities,
      weekStartsOn,
      customTypes: profile?.custom_activity_types || [],
      name: profile?.display_name || "",
      streak: weekStreak,
    }),
    [
      workoutSessions,
      allActivities,
      weekStartsOn,
      profile?.custom_activity_types,
      profile?.display_name,
      weekStreak,
    ],
  );
  const activities = useMemo(
    () => allActivities.filter(isTrainingActivity),
    [allActivities],
  );

  const todayKey = todayIsoKey();
  const dayKey = day || todayKey;
  const viewDate = day ? new Date(`${day}T12:00`) : new Date();
  const dayLabel = day
    ? viewDate.toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    : "Today";

  // ── Score ──
  const scores = useMemo(
    () =>
      scoreHistory({
        days: SCORE_DAYS,
        telemetry,
        workoutSessions,
        activities,
      }),
    [telemetry, workoutSessions, activities],
  );
  const pastDay = day
    ? computeScore({ telemetry, workoutSessions, activities, date: viewDate })
    : null;
  const score = pastDay ? pastDay.score : scores.at(-1).value;
  const shownSignals = pastDay ? pastDay.signals : signals;
  const warnings = shownSignals
    .filter((s) => s.status === "watch")
    .map((s) => `${s.text}.`)
    .join(" ");

  // ── Plan ──
  const { latest: latestScan, deltas } = computeBodyCompDeltas(bodyScans);
  const goalContext = {
    weekSummary,
    monthSummary,
    latestBodyScan: latestScan,
    exerciseRecords,
  };
  const activeGoals = goals.filter((g) => g.status === "active");
  const gymTarget = Number(
    activeGoals.find((g) => g.activity_type === "gym")?.target_value ||
      profile?.preferred_gym_days ||
      3,
  );
  const targetBfPct =
    Number(
      activeGoals.find((g) => g.metric === "body_fat_pct")?.target_value,
    ) || 17.5;
  const nextRoutine = pickNextRoutine(routines, workoutSessions);
  const sessionsOn = (key) =>
    [...workoutSessions, ...activities].filter(
      (s) => todayIsoKey(new Date(s.started_at)) === key,
    );
  const plan = computeTodayPlan({
    readiness,
    signals,
    goals,
    weekSummary,
    monthSummary,
    nextRoutine,
    trainedToday: sessionsOn(todayKey).length > 0,
  });
  const busyWeek = evaluateBusyWeekPlan({
    weekSummary,
    gymGoalTarget: gymTarget,
    routines,
  });
  const deload = detectDeloadSignal(workoutSets);
  const recomp = computeRecompCoach({
    scans: bodyScans,
    exerciseRecords,
    targetBfPct,
  });
  const review = buildWeeklyReview({
    workoutSessions,
    activities,
    telemetry,
    gymTarget,
    weekStartsOn,
  });

  const workoutAction = hasActiveDraft
    ? { label: "Resume workout", isMain: true, run: onResumeWorkout }
    : {
        label: `Start ${nextRoutine?.title || "a workout"}`,
        isMain: plan.kind === "workout",
        run: () => onStartWorkout(nextRoutine || null),
      };

  // ── Scene ──
  const sceneTime = day ? new Date(`${day}T23:59`) : new Date();
  const muscles = recentMuscles({
    workoutSessions,
    workoutSets,
    activities,
    now: sceneTime,
  });

  // ── Targets ──
  const targets = activeGoals
    .filter((g) => g.category === "activity")
    .slice(0, 3)
    .map((g) => {
      const { current, pct } = evaluateGoal(g, goalContext);
      const { label, key, color } = getActivityMeta(
        g.activity_type,
        customTypes,
      );
      const isCount = g.metric === "sessions";
      return {
        key: g.id,
        label: isCount ? label : `${label} ${g.unit}`,
        art: key,
        color,
        isCount,
        current,
        target: Number(g.target_value),
        pct,
        period: g.period === "monthly" ? "this month" : "this week",
      };
    });

  const minutes = sessionsOn(dayKey).reduce(
    (sum, s) => sum + (Number(s.duration_sec) || 0) / 60,
    0,
  );
  const sleep = dailySeries(telemetry, "sleep_total_min").find(
    (p) => p.date === dayKey,
  )?.value;
  const stepDays = dailySeries(telemetry, "steps").filter((p) => p.value > 0);
  const steps = stepDays.find((p) => p.date === dayKey)?.value;
  const earlierSteps = stepDays
    .filter((p) => p.date < dayKey)
    .slice(-28)
    .map((p) => p.value);
  const usualSteps =
    earlierSteps.length >= 5 ? Math.round(average(earlierSteps)) : null;
  const meters = [
    {
      key: "active",
      label: "Active time",
      value: formatDuration(minutes * 60),
      note: `of ${ACTIVE_MINUTES}m`,
      pct: (minutes / ACTIVE_MINUTES) * 100,
      color: "var(--amber)",
    },
    {
      key: "sleep",
      label: "Sleep",
      value: sleep == null ? "–" : formatDuration(sleep * 60),
      note: sleep == null ? "not recorded" : "of 7h",
      pct: ((sleep || 0) / SLEEP_MINUTES) * 100,
      color: "var(--sky)",
    },
    steps != null &&
      usualSteps != null && {
        key: "steps",
        label: "Steps",
        value: steps.toLocaleString(),
        note: `usual ${usualSteps.toLocaleString()}`,
        pct: (steps / usualSteps) * 100,
        color: "var(--accent)",
      },
  ].filter(Boolean);

  // ── Recaps, coach and feed ──
  const recaps = ["week", "month"]
    .map((period) => ({
      period,
      recap: buildRecap({
        period,
        workoutSessions,
        activities,
        telemetry,
        customTypes,
        gymTarget,
        weekStartsOn,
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
    goals,
    goalContext,
    exerciseRecords,
  };

  const feed = [
    ...workoutSessions.map((raw) => ({ kind: "gym", raw })),
    ...activities.map((raw) => ({ kind: "activity", raw })),
  ]
    .map(({ kind, raw }) => ({
      id: raw.id,
      kind,
      title: raw.title,
      started_at: raw.started_at,
      duration_sec: raw.duration_sec,
      raw,
    }))
    .sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
  const shownFeed = day
    ? feed.filter((e) => todayIsoKey(new Date(e.started_at)) === day)
    : feed.slice(0, 4);

  return (
    <div className="stack overview">
      {isCustomising && (
        <AvatarSheet
          onSave={onSaveAvatar}
          onClose={() => setIsCustomising(false)}
        />
      )}
      <DayScene
        key={dayKey}
        onCustomise={() => setIsCustomising(true)}
        place={day ? placeForDay(sessionsOn(day)) : placeForPlan(plan.kind)}
        air={day ? "day" : airFor(sceneTime)}
        score={score}
        change={scoreChange(scores, dayKey)}
        title={day ? PAST_TITLES[scoreBand(score).key] : plan.title}
        text={
          day
            ? warnings ||
              (score == null
                ? "Your watch did not record enough to work one out."
                : "Nothing in your numbers stood out.")
            : plan.detail
        }
        pins={buildPins({
          signals: shownSignals,
          muscles,
          now: sceneTime,
          isPast: Boolean(day),
        })}
        muscles={muscles}
        action={day ? null : workoutAction}
        isPast={Boolean(day)}
        onDetails={() => onNavigate("progress", "recovery")}
      />

      {busyWeek && plan.kind === "workout" && (
        <div className="banner warn">
          <div className="row" style={{ flex: 1, minWidth: 200 }}>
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
        <div className="banner warn">
          <div className="row">
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span className="small">{deload.message}</span>
          </div>
        </div>
      )}

      <WeekBoard
        weekGrid={buildWeekActivityGrid({
          workoutSessions,
          activities,
          now: viewDate,
          weekStartsOn,
        })}
        selectedKey={day}
        todayKey={todayKey}
        onSelectDay={onSelectDay}
        review={review}
        customTypes={customTypes}
      />

      <Targets
        targets={targets}
        consistency={consistency}
        weekStreak={weekStreak}
        onAddGoal={() => onNavigate("goals")}
      />

      <div className="bento bento-even">
        <DayCard
          dayLabel={dayLabel}
          meters={meters}
          habits={profile?.daily_habits?.[dayKey] || {}}
          weightKg={latestScan?.weight_kg}
          onToggleHabit={(key, next) => onToggleHabit(dayKey, key, next)}
        />
        <div className="card-stack">
          {recaps.length > 0 && (
            <div className="poster-row">
              {recaps.map(({ period, recap }) => (
                <button
                  key={period}
                  type="button"
                  className="paint ink poster"
                  onClick={() => setOpenRecap({ period, recap })}
                >
                  <ArrowUpRight size={22} />
                  <strong>{recap.slides[1].value}</strong>
                  <span>
                    {recap.title}, {recap.slides[0].value}
                  </span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsSharing(true)}
          >
            <Share2 size={17} /> Share my progress
          </button>
          <section className="card coach-ask">
            <div className="row">
              <span className="coach-orb" aria-hidden="true">
                <Sparkles size={18} />
              </span>
              <h2>Ask your coach</h2>
            </div>
            <div className="row-wrap">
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
        </div>
      </div>

      <TrendChart
        telemetry={telemetry}
        workoutSessions={workoutSessions}
        activities={activities}
        scores={scores}
        onConnect={() => onNavigate("settings")}
      />

      <div className="bento bento-even">
        <BodyGoalsCard
          latestScan={latestScan}
          deltas={deltas}
          recomp={recomp}
          projectedGoal={targetBfPct}
          goals={goals}
          goalContext={goalContext}
          exerciseRecords={exerciseRecords}
          unit={profile?.weight_unit || "kg"}
          onOpenBodyScan={onOpenBodyScan}
          onNavigate={onNavigate}
        />
        <section className="card card-stack">
          <div className="row-between">
            <h2>{day ? dayLabel : "Recent activity"}</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate("progress")}
            >
              See all
            </button>
          </div>
          {shownFeed.length === 0 ? (
            <div className="empty-state">
              <p className="small muted">
                {day
                  ? "No training this day. Rest counts too."
                  : "Nothing here yet. Log your first session or connect your watch."}
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onQuickLog}
              >
                <Plus size={14} /> Quick log
              </button>
            </div>
          ) : (
            <div className="stack-sm">
              {shownFeed.map((entry) => (
                <SessionRow
                  key={entry.id}
                  entry={entry}
                  customTypes={customTypes}
                  onOpen={onOpenDetail}
                  onEdit={onEditItem}
                  onDelete={onDeleteItem}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <Suspense fallback={null}>
        {isSharing && (
          <ShareSheet
            data={shareData}
            onToast={onToast}
            onClose={() => setIsSharing(false)}
          />
        )}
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
