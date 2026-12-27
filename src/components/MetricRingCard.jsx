import React from "react";
import { Check } from "lucide-react";
import { DAILY_HABITS } from "../lib/coach";
import { HeroRings } from "./HeroRings";

export function MetricRingCard({
  rings,
  meters,
  dayLabel,
  habits,
  onToggleHabit,
  onAddGoal,
}) {
  const done = rings.filter((r) => r.pct >= 100).length;
  return (
    <section className="card card-stack">
      <div className="row-between">
        <h3>Your targets</h3>
        {rings.length > 0 && (
          <span className="small muted">
            {done} of {rings.length} reached
          </span>
        )}
      </div>

      {rings.length > 0 ? (
        <div className="ring-row">
          <HeroRings rings={rings} size={124} />
          <ul className="ring-legend">
            {rings.map((r) => (
              <li key={r.key}>
                <span
                  className="legend-dot"
                  style={{ background: r.color, flexShrink: 0 }}
                />
                <span>
                  {r.label}
                  {r.period && <span className="tiny muted"> {r.period}</span>}
                </span>
                <strong>{r.value}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="empty-state">
          <p className="small muted">
            Set a weekly target and your progress shows up here.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onAddGoal}
          >
            Add a goal
          </button>
        </div>
      )}

      <div className="small muted">{dayLabel}</div>
      {meters.map((m) => (
        <div key={m.key} className="meter">
          <div className="row-between small">
            <span>{m.label}</span>
            <span>
              <span className="meter-value">{m.value}</span>
              <span className="muted"> {m.note}</span>
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(100, m.pct)}%`,
                background: m.color,
              }}
            />
          </div>
        </div>
      ))}

      <div className="habit-row">
        {DAILY_HABITS.map((h) => {
          const isDone = Boolean(habits[h.key]);
          return (
            <button
              key={h.key}
              type="button"
              className={`habit-pill ${isDone ? "done" : ""}`}
              aria-pressed={isDone}
              onClick={() => onToggleHabit(h.key, !isDone)}
            >
              {isDone ? <Check size={14} /> : <span>{h.emoji}</span>}
              <span>{h.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
