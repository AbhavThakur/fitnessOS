import React, { useState } from "react";
import { evaluateGoal, formatWeight } from "../lib/metrics";
import { Segmented } from "./Segmented";
import { BODY_LOOK } from "../data/defaults";
import { ArtDot } from "./Art";

const METRICS = [
  { key: "weight_kg", label: "Weight", unit: " kg", lowerBetter: true },
  { key: "body_fat_pct", label: "Body fat", unit: "%", lowerBetter: true },
  { key: "skeletal_muscle_kg", label: "Muscle", unit: " kg" },
  {
    key: "visceral_fat",
    label: "Belly fat level",
    unit: "",
    lowerBetter: true,
  },
];

const TABS = [
  { key: "body", label: "Body" },
  { key: "goals", label: "Goals" },
  { key: "lifts", label: "Best lifts" },
];

function Bar({ pct, color = "var(--accent)" }) {
  return (
    <div className="progress-track">
      <div
        className="progress-fill"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  );
}

function Empty({ text, label, onClick }) {
  return (
    <div className="empty-state">
      <p className="small muted">{text}</p>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={onClick}
      >
        {label}
      </button>
    </div>
  );
}

export function BodyGoalsCard({
  latestScan,
  deltas,
  recomp,
  projectedGoal,
  goals,
  goalContext,
  exerciseRecords,
  unit,
  onOpenBodyScan,
  onNavigate,
}) {
  const [tab, setTab] = useState("body");
  const active = goals.filter((g) => g.status === "active");

  return (
    <section className="card card-stack">
      <div className="row-between">
        <h2>Your progress</h2>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            tab === "body"
              ? onNavigate("progress", "body")
              : onNavigate(tab === "goals" ? "goals" : "train")
          }
        >
          See all
        </button>
      </div>
      <Segmented
        label="Progress type"
        options={TABS}
        value={tab}
        onChange={setTab}
      />

      {tab === "body" &&
        (latestScan ? (
          <>
            {METRICS.filter((m) => latestScan[m.key] != null).map((m) => {
              const goal = active.find(
                (g) => g.category === "body_comp" && g.metric === m.key,
              );
              const delta = deltas?.[m.key];
              const isGood = m.lowerBetter ? delta < 0 : delta > 0;
              const pct = goal ? evaluateGoal(goal, goalContext).pct : 0;
              const look = BODY_LOOK[m.key];
              return (
                <div key={m.key} className="meter">
                  <div className="row-between">
                    <span className="row">
                      <ArtDot name={look.art} color={look.color} />
                      {m.label}
                    </span>
                    <span>
                      <span className="meter-value">
                        {m.key === "weight_kg"
                          ? formatWeight(latestScan.weight_kg, unit)
                          : `${latestScan[m.key]}${m.unit}`}
                      </span>
                      {goal && (
                        <span className="muted">
                          {" "}
                          goal {Number(goal.target_value)}
                          {m.unit}
                        </span>
                      )}
                      {Boolean(delta) && (
                        <span className={`delta ${isGood ? "good" : "bad"}`}>
                          {" "}
                          {delta > 0 ? "+" : "−"}
                          {Math.abs(delta)}
                        </span>
                      )}
                    </span>
                  </div>
                  {pct > 0 && <Bar pct={pct} color={look.color} />}
                </div>
              );
            })}
            <details className="minor-entries">
              <summary>What this means</summary>
              <p className="small secondary">
                {recomp.headline}. {recomp.summary}
                {recomp.projectedDate
                  ? ` At this pace you reach ${projectedGoal}% body fat around ${recomp.projectedDate}.`
                  : ""}
              </p>
              {recomp.nutrition && (
                <p className="small secondary" style={{ marginTop: 8 }}>
                  Food guide: {recomp.nutrition.proteinMinG} to{" "}
                  {recomp.nutrition.proteinMaxG} g protein and about{" "}
                  {recomp.nutrition.recompKcalLow.toLocaleString()} to{" "}
                  {recomp.nutrition.recompKcalHigh.toLocaleString()} kcal a day.
                </p>
              )}
            </details>
          </>
        ) : (
          <Empty
            text="Log a weigh-in or a body scan to see how you are changing."
            label="Add a weigh-in"
            onClick={() => onOpenBodyScan("weigh_in")}
          />
        ))}

      {tab === "goals" &&
        (active.length > 0 ? (
          active.slice(0, 6).map((g) => {
            const { current, pct, met, periodLabel } = evaluateGoal(
              g,
              goalContext,
            );
            return (
              <div key={g.id} className="meter">
                <div className="row-between small">
                  <span>
                    {g.title} <span className="muted">{periodLabel}</span>
                  </span>
                  <span>
                    <span className="meter-value">{current ?? "–"}</span>
                    <span className="muted">
                      {" "}
                      / {Number(g.target_value)} {g.unit}
                    </span>
                  </span>
                </div>
                <Bar pct={pct} color={met ? "var(--accent)" : "var(--sky)"} />
              </div>
            );
          })
        ) : (
          <Empty
            text="You have no goals yet. Pick one thing to aim for."
            label="Add a goal"
            onClick={() => onNavigate("goals")}
          />
        ))}

      {tab === "lifts" &&
        (exerciseRecords.length > 0 ? (
          exerciseRecords.slice(0, 5).map((r) => (
            <div key={r.slug} className="row-between small">
              <span>{r.name}</span>
              <span>
                <span className="meter-value">{r.weight_kg} kg</span>
                <span className="muted"> × {r.reps}</span>
              </span>
            </div>
          ))
        ) : (
          <Empty
            text="Log a gym session here and your best lifts show up."
            label="Go to workouts"
            onClick={() => onNavigate("train")}
          />
        ))}
    </section>
  );
}
