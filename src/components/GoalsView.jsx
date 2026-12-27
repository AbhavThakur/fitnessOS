import React, { useState } from "react";
import { Plus, Trash2, Edit3, X, Pause, Play } from "lucide-react";
import { PageBanner } from "./PageBanner";
import { Art } from "./Art";
import {
  BODY_LOOK,
  BUILT_IN_ACTIVITY_TYPES,
  getActivityMeta,
} from "../data/defaults";
import { evaluateGoal } from "../lib/metrics";
import { Modal } from "./Modal";

const withUnit = (value, unit) =>
  unit === "%" ? `${value}%` : unit === "idx" ? `${value}` : `${value} ${unit}`;

export function GoalsView({
  profile,
  goals,
  exercises,
  weekSummary,
  monthSummary,
  latestBodyScan,
  exerciseRecords,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
}) {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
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
        place="court"
        title="Goals"
        text={
          activeGoals.length > 0
            ? `${activeGoals.filter((g) => evaluateGoal(g, goalContext).met).length} of ${activeGoals.length} goals reached.`
            : "Pick one thing to aim for."
        }
      />

      {goals.length > 0 && (
        <div className="page-tools">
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
      )}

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
