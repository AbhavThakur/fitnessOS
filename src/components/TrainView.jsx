import React, { lazy, Suspense, useState, useEffect } from "react";
import {
  Camera,
  Play,
  Plus,
  Trash2,
  Check,
  Calculator,
  ChevronUp,
  ChevronDown,
  Edit3,
  Clock,
  X,
  TrendingUp,
} from "lucide-react";
import { Segmented } from "./Segmented";
import { PageBanner } from "./PageBanner";
import { Athlete } from "./Athlete";
import { EXERCISE_CATEGORIES } from "../data/defaults";
import {
  suggestNextTarget,
  computeSessionTotals,
  computeExerciseHistory,
  formatTimerClock,
} from "../lib/metrics";
import { SmoothTrendChart } from "./Charts";
import { Modal } from "./Modal";
import { addCheckedSet } from "../lib/form";
import { MOVES } from "../lib/formMoves";
import { FormGuide } from "./FormGuide";
import { HowToLink } from "./HowToLink";

const FormCheck = lazy(() =>
  import("./FormCheck").then((m) => ({ default: m.FormCheck })),
);
// Brings the 3D library with it
const ExerciseGuide = lazy(() =>
  import("./ExerciseGuide").then((m) => ({ default: m.ExerciseGuide })),
);
const CHOOSE = "choose";
const GuidedWorkout = lazy(() =>
  import("./GuidedWorkout").then((m) => ({ default: m.GuidedWorkout })),
);

// Bumper plate colours, with the text that reads on each
const PLATES = [
  ["#c8342a", "#fff"],
  ["#2459b8", "#fff"],
  ["#f0b323", "#14213d"],
  ["#14734f", "#fff"],
];

// Full Body moves are left out, or one squat would light up the whole figure
const musclesOf = (routine) => [
  ...new Set((routine.exercises || []).map((e) => e.category)),
];

export function TrainView({
  routines,
  nextRoutine,
  exercises,
  workoutSets,
  exerciseRecords,
  activeDraft,
  isEasyDay,
  onStartWorkout,
  onUpdateDraft,
  onFinishDraft,
  onDiscardDraft,
  onCreateRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onCreateExercise,
  onOpenPlateCalc,
}) {
  const [subTab, setSubTab] = useState(activeDraft ? "live" : "splits");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState("draft"); // 'draft' | 'routine'
  const [editingRoutineId, setEditingRoutineId] = useState(null);
  const [newRoutineTitle, setNewRoutineTitle] = useState("");
  const [newRoutineSub, setNewRoutineSub] = useState("");
  const [selectedSlug, setSelectedSlug] = useState(
    exerciseRecords[0]?.slug || "bench_press",
  );
  const [finishing, setFinishing] = useState(false);
  // The exercise to check with the camera, or CHOOSE to pick one first
  const [formSlug, setFormSlug] = useState(null);
  const [isGuided, setIsGuided] = useState(false);

  const effectiveSubTab = !activeDraft && subTab === "live" ? "splits" : subTab;

  // Single 1s ticker drives both elapsed clock & background-safe rest timer
  useEffect(() => {
    if (!activeDraft) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeDraft]);

  const elapsedSec = activeDraft
    ? Math.max(
        0,
        Math.floor((nowMs - new Date(activeDraft.started_at).getTime()) / 1000),
      )
    : 0;
  const restLeftSec = activeDraft?.rest_end_ms
    ? Math.max(0, Math.ceil((activeDraft.rest_end_ms - nowMs) / 1000))
    : 0;

  // Notify once when rest timer hits 0
  useEffect(() => {
    if (
      activeDraft?.rest_end_ms &&
      restLeftSec === 0 &&
      nowMs >= activeDraft.rest_end_ms
    ) {
      if (navigator.vibrate) navigator.vibrate([180, 100, 180]);
      onUpdateDraft({ ...activeDraft, rest_end_ms: null });
    }
  }, [restLeftSec, nowMs, activeDraft, onUpdateDraft]);

  const getLastSetsForSlug = (slug) => {
    const matching = (workoutSets || []).filter(
      (s) => s.exercise_slug === slug && !s.is_warmup,
    );
    if (matching.length === 0) return [];
    const latestSessionId = matching[0].session_id;
    return matching.filter((s) => s.session_id === latestSessionId);
  };

  const updateDraftExercise = (exIdx, updater) => {
    const nextExercises = activeDraft.exercises.map((ex, i) =>
      i === exIdx ? updater(ex) : ex,
    );
    onUpdateDraft({ ...activeDraft, exercises: nextExercises });
  };

  const toggleSetDone = (exIdx, setIdx) => {
    const ex = activeDraft.exercises[exIdx];
    const setObj = ex.sets[setIdx];
    const nextDone = !setObj.completed;
    const nextExercises = activeDraft.exercises.map((item, i) =>
      i === exIdx
        ? {
            ...item,
            sets: item.sets.map((s, j) =>
              j === setIdx ? { ...s, completed: nextDone } : s,
            ),
          }
        : item,
    );
    onUpdateDraft({
      ...activeDraft,
      ended_at: null,
      exercises: nextExercises,
      rest_end_ms:
        nextDone && ex.default_rest_sec > 0
          ? Date.now() + ex.default_rest_sec * 1000
          : activeDraft.rest_end_ms,
    });
  };

  const handleFinish = async () => {
    // A retry after a failed save keeps the time the workout really ended
    const endedAt = activeDraft.ended_at || new Date().toISOString();
    const finishedAtMs = new Date(endedAt).getTime();
    const flatSets = [];
    for (const ex of activeDraft.exercises) {
      let workingNum = 0;
      for (const s of ex.sets) {
        if (!s.completed) continue;
        if (!s.is_warmup) workingNum += 1;
        flatSets.push({
          exercise_slug: ex.slug,
          exercise_name: ex.name,
          category: ex.category,
          set_number: s.is_warmup ? 1 : workingNum,
          weight_kg: Number(s.weight_kg) || 0,
          reps: Number(s.reps) || 0,
          duration_sec:
            ex.tracking_mode === "duration" ? Number(s.reps) || 0 : null,
          is_warmup: Boolean(s.is_warmup),
          // 1ms apart so set order survives the round trip
          completed_at: new Date(finishedAtMs + flatSets.length).toISOString(),
        });
      }
    }
    const totals = computeSessionTotals(flatSets);
    setFinishing(true);
    const saved = await onFinishDraft(
      {
        id: activeDraft.id,
        routine_id: activeDraft.routine_id || null,
        title: activeDraft.title,
        started_at: activeDraft.started_at,
        ended_at: endedAt,
        duration_sec: Math.max(
          0,
          (finishedAtMs - new Date(activeDraft.started_at).getTime()) / 1000,
        ),
        total_sets: totals.totalSets,
        working_sets: totals.workingSets,
        total_volume_kg: totals.totalVolumeKg,
        notes: activeDraft.notes || "",
      },
      flatSets,
    );
    if (saved === false && flatSets.length > 0)
      onUpdateDraft({ ...activeDraft, ended_at: endedAt });
    setFinishing(false);
  };

  const editingRoutine =
    routines.find((r) => r.id === editingRoutineId) || null;
  const historyPoints = computeExerciseHistory(workoutSets, selectedSlug);

  const handleAddExerciseChoice = (ex) => {
    const cfg = {
      slug: ex.slug,
      name: ex.name,
      category: ex.category,
      tracking_mode: ex.tracking_mode || "weight_reps",
      default_sets: ex.default_sets || 3,
      default_reps: ex.default_reps || 10,
      default_rest_sec: ex.default_rest_sec || 90,
    };
    if (pickerMode === "draft" && activeDraft) {
      const last = getLastSetsForSlug(ex.slug);
      const hint = suggestNextTarget(last, cfg.default_reps);
      const sets = Array.from({ length: cfg.default_sets }, () => ({
        weight_kg: hint?.weight_kg ?? last[0]?.weight_kg ?? 0,
        reps: hint?.reps ?? cfg.default_reps,
        is_warmup: false,
        completed: false,
      }));
      onUpdateDraft({
        ...activeDraft,
        exercises: [...activeDraft.exercises, { ...cfg, sets }],
      });
    } else if (pickerMode === "routine" && editingRoutine) {
      onUpdateRoutine(editingRoutine.id, {
        exercises: [...(editingRoutine.exercises || []), cfg],
      });
    }
    setPickerOpen(false);
  };

  const nextSetFor = (slug) => {
    const running = activeDraft?.exercises.findLast((e) => e.slug === slug);
    return (
      running?.sets.find((s) => !s.completed && !s.is_warmup) ||
      running?.sets.at(-1)
    );
  };

  const weightFor = (slug) =>
    Number((nextSetFor(slug) || getLastSetsForSlug(slug)[0])?.weight_kg || 0);

  const targetFor = (slug) =>
    Math.round(
      Number(
        nextSetFor(slug)?.reps ||
          exercises.find((e) => e.slug === slug)?.default_reps,
      ),
    ) || 10;

  const allSets = activeDraft?.exercises.flatMap((e) => e.sets) || [];
  const hasStarted = allSets.some((s) => s.completed);

  return (
    <div className="stack">
      <PageBanner
        place="gym"
        title="Workouts"
        text={
          activeDraft
            ? `${activeDraft.title} is running.`
            : nextRoutine
              ? `Next up is ${nextRoutine.title}.`
              : "Build your first split and start lifting."
        }
      />

      <div className="page-tools">
        <Segmented
          label="Workout section"
          options={[
            activeDraft && {
              key: "live",
              label: `Live (${formatTimerClock(elapsedSec)})`,
            },
            { key: "splits", label: "Splits" },
            { key: "guide", label: "3D guide" },
            { key: "progress", label: "Best lifts" },
          ].filter(Boolean)}
          value={effectiveSubTab}
          onChange={setSubTab}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onOpenPlateCalc(60)}
        >
          <Calculator size={16} /> Plate maths
        </button>
      </div>

      {formSlug && (
        <Suspense fallback={null}>
          <FormCheck
            exercises={exercises}
            initialSlug={formSlug === CHOOSE ? null : formSlug}
            weightFor={weightFor}
            targetFor={targetFor}
            hasWorkout={Boolean(activeDraft)}
            onAdd={(exercise, set) => {
              onUpdateDraft(addCheckedSet(activeDraft, exercise, set));
              setFormSlug(null);
              setSubTab("live");
            }}
            onClose={() => setFormSlug(null)}
          />
        </Suspense>
      )}

      {isGuided && activeDraft && (
        <Suspense fallback={null}>
          <GuidedWorkout
            draft={activeDraft}
            isEasyDay={isEasyDay && !hasStarted}
            isSaving={finishing}
            onUpdateDraft={onUpdateDraft}
            onSave={handleFinish}
            onClose={() => setIsGuided(false)}
          />
        </Suspense>
      )}

      {effectiveSubTab === "guide" && (
        <Suspense fallback={<p className="muted">Loading the 3D guide…</p>}>
          <ExerciseGuide exercises={exercises} onCheck={setFormSlug} />
        </Suspense>
      )}

      {effectiveSubTab === "live" && allSets.some((s) => !s.completed) && (
        <section className="paint court form-invite">
          <div>
            <h2>Let me guide you</h2>
            <p>
              A voice leads you through every exercise, set and rest. The camera
              counts your reps where it can.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsGuided(true)}
            >
              <Play size={18} />{" "}
              {hasStarted ? "Continue with the guide" : "Start the guide"}
            </button>
          </div>
        </section>
      )}

      {effectiveSubTab === "splits" && (
        <section className="paint court form-invite">
          <div>
            <h2>Check your form</h2>
            <p>
              Train in front of your phone and hear every rep counted, with one
              tip for the next set. It knows{" "}
              {exercises.filter((e) => MOVES[e.slug]).length} of your exercises.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setFormSlug(CHOOSE)}
            >
              <Camera size={18} /> Choose an exercise
            </button>
          </div>
          <div className="form-invite-moves">
            <FormGuide move={MOVES.barbell_squat} />
            <FormGuide move={MOVES.overhead_press} />
            <FormGuide move={MOVES.barbell_curl} />
          </div>
        </section>
      )}

      {/* ── LIVE WORKOUT LOGGER ─────────────────────────────────────────── */}
      {effectiveSubTab === "live" && activeDraft && (
        <div className="stack">
          <div className="card card-accent">
            <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
              <div>
                <div className="eyebrow" style={{ color: "var(--accent)" }}>
                  Active Session
                </div>
                <input
                  className="input"
                  value={activeDraft.title}
                  onChange={(e) =>
                    onUpdateDraft({ ...activeDraft, title: e.target.value })
                  }
                  style={{
                    fontWeight: 700,
                    fontSize: "1.05rem",
                    marginTop: 6,
                    maxWidth: 280,
                  }}
                />
              </div>
              <div className="row">
                <div
                  className="badge badge-accent mono"
                  style={{ padding: "6px 12px", fontSize: 13 }}
                >
                  <Clock size={14} /> {formatTimerClock(elapsedSec)}
                </div>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  disabled={finishing}
                  onClick={handleFinish}
                >
                  <Check size={15} /> {finishing ? "Saving…" : "Finish"}
                </button>
              </div>
            </div>
          </div>

          {activeDraft.exercises.length === 0 ? (
            <div className="empty-state">
              <p className="small muted">
                Freestyle workout ready — add your first exercise.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPickerMode("draft");
                  setPickerOpen(true);
                }}
              >
                <Plus size={14} /> Add Exercise
              </button>
            </div>
          ) : (
            activeDraft.exercises.map((ex, exIdx) => {
              const lastSets = getLastSetsForSlug(ex.slug);
              const hint = suggestNextTarget(lastSets, ex.default_reps);
              const isDuration = ex.tracking_mode === "duration";

              return (
                <div
                  key={`${ex.slug}-${exIdx}`}
                  className="card card-tight stack-sm"
                >
                  <div className="row-between">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{ex.name}</div>
                      <div className="tiny muted">
                        {ex.category} • Rest {ex.default_rest_sec}s
                      </div>
                      <HowToLink slug={ex.slug} name={ex.name} />
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      {MOVES[ex.slug] && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={`Check ${ex.name} with the camera`}
                          onClick={() => setFormSlug(ex.slug)}
                        >
                          <Camera size={15} /> Check
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title="Plate math"
                        aria-label={`Plate math for ${ex.name}`}
                        onClick={() =>
                          onOpenPlateCalc(ex.sets[0]?.weight_kg || 60)
                        }
                      >
                        <Calculator size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        title="Remove exercise"
                        aria-label={`Remove ${ex.name}`}
                        onClick={() =>
                          onUpdateDraft({
                            ...activeDraft,
                            exercises: activeDraft.exercises.filter(
                              (_, i) => i !== exIdx,
                            ),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {hint && (
                    <div
                      className="tiny"
                      style={{
                        color: "var(--accent)",
                        background: "var(--accent-soft)",
                        border: "1px solid var(--accent-border)",
                        borderRadius: 8,
                        padding: "6px 10px",
                      }}
                    >
                      {hint.reason}
                    </div>
                  )}

                  <div
                    className="set-row tiny muted"
                    style={{ paddingBottom: 0 }}
                  >
                    <span>Set</span>
                    <span>{isDuration ? "Added kg" : "Weight (kg)"}</span>
                    <span>{isDuration ? "Seconds" : "Reps"}</span>
                    <span style={{ textAlign: "center" }}>Done</span>
                  </div>

                  {ex.sets.map((s, setIdx) => {
                    const workingNum = ex.sets
                      .slice(0, setIdx + 1)
                      .filter((x) => !x.is_warmup).length;
                    return (
                      <div
                        key={setIdx}
                        className={`set-row ${s.completed ? "done" : ""}`}
                      >
                        <button
                          type="button"
                          className={`set-type-btn ${s.is_warmup ? "warmup" : ""}`}
                          title="Tap to toggle Warmup / Working"
                          aria-label={
                            s.is_warmup
                              ? "Warm-up set, tap to make it a working set"
                              : `Set ${workingNum}, tap to make it a warm-up`
                          }
                          onClick={() =>
                            updateDraftExercise(exIdx, (cur) => ({
                              ...cur,
                              sets: cur.sets.map((item, j) =>
                                j === setIdx
                                  ? { ...item, is_warmup: !item.is_warmup }
                                  : item,
                              ),
                            }))
                          }
                        >
                          {s.is_warmup ? "W" : workingNum}
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          onFocus={(e) => e.target.select()}
                          step="0.5"
                          min="0"
                          className="input mono"
                          value={s.weight_kg}
                          onChange={(e) =>
                            updateDraftExercise(exIdx, (cur) => ({
                              ...cur,
                              sets: cur.sets.map((item, j) =>
                                j === setIdx
                                  ? { ...item, weight_kg: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                          aria-label="Weight in kg"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          onFocus={(e) => e.target.select()}
                          step="1"
                          min="0"
                          className="input mono"
                          value={s.reps}
                          onChange={(e) =>
                            updateDraftExercise(exIdx, (cur) => ({
                              ...cur,
                              sets: cur.sets.map((item, j) =>
                                j === setIdx
                                  ? { ...item, reps: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                          aria-label={isDuration ? "Seconds" : "Reps"}
                        />
                        <button
                          type="button"
                          className={`set-check ${s.completed ? "checked" : ""}`}
                          onClick={() => toggleSetDone(exIdx, setIdx)}
                          aria-pressed={s.completed}
                          aria-label="Mark set complete"
                        >
                          <Check size={18} />
                        </button>
                      </div>
                    );
                  })}

                  <div
                    className="row"
                    style={{ justifyContent: "space-between", marginTop: 4 }}
                  >
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const prev = ex.sets[ex.sets.length - 1];
                        updateDraftExercise(exIdx, (cur) => ({
                          ...cur,
                          sets: [
                            ...cur.sets,
                            {
                              weight_kg: prev?.weight_kg ?? 0,
                              reps: prev?.reps ?? ex.default_reps,
                              is_warmup: false,
                              completed: false,
                            },
                          ],
                        }));
                      }}
                    >
                      <Plus size={14} /> Add Set
                    </button>
                    {ex.sets.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          updateDraftExercise(exIdx, (cur) => ({
                            ...cur,
                            sets: cur.sets.slice(0, -1),
                          }))
                        }
                      >
                        Remove last
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}

          <div className="field">
            <label className="label" htmlFor="live-notes">
              Workout Notes (optional)
            </label>
            <textarea
              id="live-notes"
              className="textarea"
              placeholder="Energy level, cues, soreness…"
              value={activeDraft.notes || ""}
              onChange={(e) =>
                onUpdateDraft({ ...activeDraft, notes: e.target.value })
              }
            />
          </div>

          <div className="row" style={{ flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => {
                setPickerMode("draft");
                setPickerOpen(true);
              }}
            >
              <Plus size={16} /> Add Exercise
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={onDiscardDraft}
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* ── SPLITS & ROUTINE ARCHITECT ──────────────────────────────────── */}
      {effectiveSubTab === "splits" && (
        <div className="stack">
          <div className="row-between" style={{ flexWrap: "wrap" }}>
            <p>The painted muscles are the ones each workout trains.</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onStartWorkout(null)}
            >
              <Play size={14} /> Freestyle
            </button>
          </div>

          <div className="split-grid">
            {routines.map((rt, i) => (
              <article
                key={rt.id}
                className="split"
                style={{
                  "--plate": PLATES[i % PLATES.length][0],
                  "--on-plate": PLATES[i % PLATES.length][1],
                }}
              >
                <div className="split-head">
                  <div style={{ minWidth: 0 }}>
                    <h2>{rt.title}</h2>
                    <div>
                      {rt.subtitle || `${rt.exercises?.length || 0} exercises`}
                    </div>
                  </div>
                  <div className="split-figure">
                    <Athlete place="stand" muscles={musclesOf(rt)} />
                  </div>
                </div>

                <div className="split-body">
                  <ul className="split-list">
                    {(rt.exercises || []).slice(0, 6).map((e, n) => (
                      <li key={`${e.slug}-${n}`}>
                        <HowToLink slug={e.slug} name={e.name} asName />
                        <span>
                          {e.default_sets} × {e.default_reps}
                        </span>
                      </li>
                    ))}
                    {(rt.exercises?.length || 0) === 0 && (
                      <li className="muted">No exercises yet</li>
                    )}
                    {(rt.exercises?.length || 0) > 6 && (
                      <li className="muted">
                        and {rt.exercises.length - 6} more
                      </li>
                    )}
                  </ul>
                  <div className="split-foot">
                    <button
                      type="button"
                      className={`btn ${rt.id === nextRoutine?.id && !activeDraft ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => onStartWorkout(rt)}
                    >
                      <Play size={15} fill="currentColor" /> Start {rt.title}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon-sm"
                      onClick={() => {
                        setEditingRoutineId(
                          editingRoutineId === rt.id ? null : rt.id,
                        );
                        setNewRoutineTitle(rt.title);
                        setNewRoutineSub(rt.subtitle || "");
                      }}
                      aria-label={`Edit ${rt.title}`}
                    >
                      <Edit3 size={16} />
                    </button>
                    {routines.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        onClick={() => onDeleteRoutine(rt)}
                        aria-label={`Delete ${rt.title}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}

            <button
              type="button"
              className="split-new"
              onClick={async () => {
                const created = await onCreateRoutine({
                  title: "Custom Split",
                  subtitle: "Editable workout",
                  schedule_tag: "Custom",
                  sort_order: routines.length,
                  exercises: [],
                });
                if (created) {
                  setEditingRoutineId(created.id);
                  setNewRoutineTitle(created.title);
                  setNewRoutineSub(created.subtitle || "");
                }
              }}
            >
              <Plus size={24} />
              New split
            </button>
          </div>

          {editingRoutine && (
            <div
              className="card stack-sm"
              style={{ borderColor: "var(--accent-border)" }}
            >
              <div className="row-between">
                <h3>Editing: {editingRoutine.title}</h3>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon-sm"
                  onClick={() => setEditingRoutineId(null)}
                  aria-label="Close editor"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <input
                  className="input"
                  value={newRoutineTitle}
                  onChange={(e) => setNewRoutineTitle(e.target.value)}
                  placeholder="Split title"
                />
                <input
                  className="input"
                  value={newRoutineSub}
                  onChange={(e) => setNewRoutineSub(e.target.value)}
                  placeholder="Subtitle (muscle focus)"
                />
              </div>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    onUpdateRoutine(editingRoutine.id, {
                      title: newRoutineTitle.trim() || editingRoutine.title,
                      subtitle: newRoutineSub.trim(),
                    })
                  }
                >
                  Save Title
                </button>
              </div>

              <div className="stack-sm">
                {(editingRoutine.exercises || []).map((ex, idx) => (
                  <div
                    key={`${ex.slug}-${idx}`}
                    className="list-item"
                    style={{ padding: "10px 12px", flexWrap: "wrap" }}
                  >
                    <div
                      className="row"
                      style={{ gap: 8, minWidth: 0, flex: 1 }}
                    >
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm reorder-btn"
                          aria-label={`Move ${ex.name} up`}
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...editingRoutine.exercises];
                            [next[idx - 1], next[idx]] = [
                              next[idx],
                              next[idx - 1],
                            ];
                            onUpdateRoutine(editingRoutine.id, {
                              exercises: next,
                            });
                          }}
                        >
                          <ChevronUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm reorder-btn"
                          aria-label={`Move ${ex.name} down`}
                          disabled={idx === editingRoutine.exercises.length - 1}
                          onClick={() => {
                            const next = [...editingRoutine.exercises];
                            [next[idx + 1], next[idx]] = [
                              next[idx],
                              next[idx + 1],
                            ];
                            onUpdateRoutine(editingRoutine.id, {
                              exercises: next,
                            });
                          }}
                        >
                          <ChevronDown size={13} />
                        </button>
                      </div>
                      <div>
                        <div className="small" style={{ fontWeight: 600 }}>
                          {ex.name}
                        </div>
                        <div className="tiny muted">
                          {ex.default_sets}×{ex.default_reps} •{" "}
                          {ex.default_rest_sec}s rest
                        </div>
                        <HowToLink slug={ex.slug} name={ex.name} />
                      </div>
                    </div>

                    <div className="row" style={{ gap: 4 }}>
                      <RoutineNumber
                        label={`Sets of ${ex.name}`}
                        max={12}
                        value={ex.default_sets}
                        onCommit={(default_sets) =>
                          onUpdateRoutine(editingRoutine.id, {
                            exercises: editingRoutine.exercises.map(
                              (item, j) =>
                                j === idx ? { ...item, default_sets } : item,
                            ),
                          })
                        }
                      />
                      <RoutineNumber
                        label={`Reps or seconds of ${ex.name}`}
                        max={300}
                        value={ex.default_reps}
                        onCommit={(default_reps) =>
                          onUpdateRoutine(editingRoutine.id, {
                            exercises: editingRoutine.exercises.map(
                              (item, j) =>
                                j === idx ? { ...item, default_reps } : item,
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon-sm"
                        aria-label={`Remove ${ex.name}`}
                        onClick={() =>
                          onUpdateRoutine(editingRoutine.id, {
                            exercises: editingRoutine.exercises.filter(
                              (_, j) => j !== idx,
                            ),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setPickerMode("routine");
                  setPickerOpen(true);
                }}
              >
                <Plus size={14} /> Add Exercise
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── 1RM & EXERCISE PROGRESSION ──────────────────────────────────── */}
      {effectiveSubTab === "progress" && (
        <div className="stack">
          <div className="card">
            <div
              className="row-between"
              style={{ flexWrap: "wrap", marginBottom: 14 }}
            >
              <div className="row" style={{ gap: 8 }}>
                <TrendingUp size={18} color="var(--accent)" />
                <h3>Your strength over time</h3>
              </div>
              <select
                className="select"
                style={{ maxWidth: 240 }}
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
              >
                {exercises.map((ex) => (
                  <option key={ex.slug} value={ex.slug}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>

            <SmoothTrendChart
              data={historyPoints.map((p) => ({
                label: p.date.slice(5),
                value: p.est1RM,
              }))}
              unit=" kg"
              color="var(--accent)"
              emptyText="Log at least 1 working set of this exercise to start its progression curve."
            />
            <p className="tiny muted" style={{ marginTop: 8 }}>
              Your estimated one-rep max (1RM): the most you could lift once,
              worked out from your best set.
            </p>
          </div>

          <div className="card">
            <div className="card-header">
              <h3>Personal records</h3>
              <span className="badge badge-accent">
                {exerciseRecords.length} lifts
              </span>
            </div>

            {exerciseRecords.length === 0 ? (
              <div className="empty-state">
                <p className="small muted">
                  No PRs yet — your best working sets will appear automatically.
                </p>
              </div>
            ) : (
              <div className="stack-sm">
                {exerciseRecords.map((pr) => (
                  <div key={pr.slug} className="list-item">
                    <div>
                      <div className="small" style={{ fontWeight: 600 }}>
                        {pr.name}
                      </div>
                      <div className="tiny muted">
                        Best: {pr.weight_kg} kg × {pr.reps} •{" "}
                        {new Date(pr.date).toLocaleDateString()}
                      </div>
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: "var(--accent)",
                        fontSize: "1.1rem",
                      }}
                    >
                      {pr.est1RM} kg
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Background-Safe Rest Timer */}
      {activeDraft?.rest_end_ms && restLeftSec > 0 && (
        <div className="rest-bar">
          <div className="row" style={{ gap: 10 }}>
            <Clock size={18} color="var(--accent)" />
            <div>
              <div className="tiny muted">Rest timer</div>
              <div
                className="mono"
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 700,
                  color: "var(--accent)",
                }}
              >
                {formatTimerClock(restLeftSec)}
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onUpdateDraft({
                  ...activeDraft,
                  rest_end_ms: activeDraft.rest_end_ms + 30000,
                })
              }
            >
              +30s
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() =>
                onUpdateDraft({ ...activeDraft, rest_end_ms: null })
              }
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Exercise Picker Modal */}
      {pickerOpen && (
        <ExercisePickerModal
          exercises={exercises}
          onPick={handleAddExerciseChoice}
          onCreateExercise={onCreateExercise}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}

/** Saves when you leave the field, because saving each keystroke let slow replies overwrite newer ones. */
function RoutineNumber({ label, max, value, onCommit }) {
  const commit = (e) => {
    const next = Math.min(
      max,
      Math.max(1, Math.round(Number(e.target.value)) || value),
    );
    e.target.value = next;
    if (next !== value) onCommit(next);
  };
  return (
    <input
      key={value}
      type="number"
      inputMode="numeric"
      min="1"
      max={max}
      className="input mono routine-number"
      aria-label={label}
      defaultValue={value}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
    />
  );
}

function ExercisePickerModal({ exercises, onPick, onCreateExercise, onClose }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [creating, setCreating] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCat, setCustomCat] = useState("Chest");
  const [customMode, setCustomMode] = useState("weight_reps");

  const filtered = exercises.filter((e) => {
    const okCat = cat === "All" || e.category === cat;
    const okQ =
      !q.trim() ||
      e.name.toLowerCase().includes(q.toLowerCase()) ||
      e.category.toLowerCase().includes(q.toLowerCase());
    return okCat && okQ;
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const created = await onCreateExercise({
      name: customName.trim(),
      category: customCat,
      tracking_mode: customMode,
      default_sets: 3,
      default_reps: customMode === "duration" ? 60 : 10,
      default_rest_sec: 90,
    });
    if (created) onPick(created);
  };

  return (
    <Modal label="Add exercise" onClose={onClose} className="stack-sm">
      <div className="row-between">
        <h3>Add Exercise</h3>
        <button
          type="button"
          className="btn btn-ghost btn-icon-sm"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      <div className="row" style={{ gap: 8 }}>
        <input
          className="input"
          placeholder="Search exercises…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setCreating((v) => !v)}
        >
          {creating ? "List" : "+ New"}
        </button>
      </div>

      {creating ? (
        <form
          onSubmit={handleCreate}
          className="stack-sm"
          style={{ paddingTop: 6 }}
        >
          <input
            className="input"
            placeholder="Exercise name"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            required
          />
          <div className="grid-2" style={{ gap: 8 }}>
            <select
              className="select"
              value={customCat}
              onChange={(e) => setCustomCat(e.target.value)}
            >
              {EXERCISE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              className="select"
              value={customMode}
              onChange={(e) => setCustomMode(e.target.value)}
            >
              <option value="weight_reps">Weight × Reps</option>
              <option value="bodyweight_reps">Bodyweight × Reps</option>
              <option value="duration">Timed (seconds)</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary">
            Create &amp; Add
          </button>
        </form>
      ) : (
        <>
          <div className="row-wrap">
            {["All", ...EXERCISE_CATEGORIES].map((c) => (
              <button
                key={c}
                type="button"
                className={`chip ${cat === c ? "active" : ""}`}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div
            className="stack-sm"
            style={{ maxHeight: 340, overflowY: "auto" }}
          >
            {filtered.map((ex) => (
              <button
                key={ex.slug}
                type="button"
                className="list-item card-interactive"
                style={{ width: "100%", textAlign: "left" }}
                onClick={() => onPick(ex)}
              >
                <div>
                  <div className="small" style={{ fontWeight: 600 }}>
                    {ex.name}
                  </div>
                  <div className="tiny muted">
                    {ex.category} • {ex.equipment}
                  </div>
                </div>
                <Plus size={16} color="var(--accent)" />
              </button>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
