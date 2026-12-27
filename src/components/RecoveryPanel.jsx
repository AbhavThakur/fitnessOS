import React from "react";
import { computeFitness } from "../lib/coach";
import { formatDuration } from "../lib/metrics";
import { DailyTrendChart, FitnessChart, SmoothTrendChart } from "./Charts";

const STATUS_LABELS = {
  good: "Good",
  ok: "Normal",
  watch: "Take care",
  learning: "Learning",
};

const HELP = {
  sleep: "Most adults recover best with 7 hours or more.",
  rhr: "Lower than your normal usually means rested. A jump of 4 or more is worth an easier day.",
  hrv: "Higher than your normal usually means recovered. Look at the trend, not one day.",
  training:
    "Big jumps in training time are when niggles tend to start. Build up gradually.",
};

export function RecoveryPanel({ signals, telemetry, trainingDays }) {
  const fitness = computeFitness(telemetry);

  if (signals.length === 0 && !fitness) {
    return (
      <div className="empty-state">
        <p className="small muted">
          No recent watch data. Connect Intervals.icu in Goals → Settings to see
          sleep and recovery here.
        </p>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="two-up">
        {signals.map((s) => (
          <section key={s.key} className={`paint ${s.key} stack-sm`}>
            <div className="row-between">
              <h2>{s.label}</h2>
              <span className="badge badge-accent">
                {STATUS_LABELS[s.status]}
              </span>
            </div>
            <div className="trend-value">{s.value}</div>
            <p>
              {s.normal ? `Your normal is ${s.normal}` : "Learning your normal"}
              {s.isToday ? "" : ", measured yesterday"}. {s.text}.
            </p>
            <p className="small muted">{HELP[s.key]}</p>
            {s.points.length > 1 && (
              <SmoothTrendChart
                data={s.points.slice(-30).map((p) => ({
                  label: new Date(`${p.date}T12:00`).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric" },
                  ),
                  value:
                    s.key === "sleep"
                      ? Math.round((p.value / 60) * 10) / 10
                      : p.value,
                }))}
                unit={s.key === "sleep" ? "h" : ""}
                color="var(--text)"
              />
            )}
            {s.key === "training" && (
              <DailyTrendChart
                points={trainingDays}
                color="var(--text)"
                name="Training"
                format={(v) => formatDuration(v * 60)}
                isBar
              />
            )}
          </section>
        ))}
      </div>
      {fitness && (
        <section className="paint fitness stack-sm">
          <div className="row-between">
            <h2>Fitness and fatigue</h2>
            <span className="badge badge-accent">{fitness.label}</span>
          </div>
          <div className="row-wrap" style={{ alignItems: "baseline", gap: 10 }}>
            <span className="kpi-num-md">{fitness.fitness}</span>
            <span className="small muted">
              fitness
              {fitness.change
                ? ` (${fitness.change > 0 ? "+" : ""}${fitness.change} in 4 weeks)`
                : ""}{" "}
              • {fitness.fatigue} fatigue
            </span>
          </div>
          <p className="small secondary">{fitness.text}</p>
          {fitness.points.length > 1 && (
            <FitnessChart data={fitness.points.slice(-42)} />
          )}
          <p className="tiny muted">
            The solid line is fitness: your training over the last six weeks.
            The dashed line is fatigue: the last week. Both come from heart
            rate, so lifting counts for less than badminton.
          </p>
        </section>
      )}
      <p className="tiny muted">These are fitness hints, not medical advice.</p>
    </div>
  );
}
