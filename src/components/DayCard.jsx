import React from "react";
import { Check } from "lucide-react";
import { dailyHabits } from "../lib/coach";
import { Art } from "./Art";

/** Time, sleep, steps and the three habits of the day shown. */
export function DayCard({ dayLabel, meters, habits, weightKg, onToggleHabit }) {
  return (
    <section className="card card-stack">
      <h2>{dayLabel}</h2>
      <div className="day-meters">
        {meters.map((m) => (
          <div key={m.key}>
            <span className="small">{m.label}</span>
            <strong>{m.value}</strong>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, m.pct)}%`,
                  background: m.color,
                }}
              />
            </div>
            <span className="small muted">{m.note}</span>
          </div>
        ))}
      </div>
      <div className="habit-row">
        {dailyHabits(weightKg).map((h) => {
          const isDone = Boolean(habits[h.key]);
          return (
            <button
              key={h.key}
              type="button"
              className={`habit-pill ${isDone ? "done" : ""}`}
              aria-pressed={isDone}
              onClick={() => onToggleHabit(h.key, !isDone)}
            >
              <span className="habit-mark" aria-hidden="true">
                {isDone ? (
                  <Check size={24} strokeWidth={3} />
                ) : (
                  <Art name={h.key} />
                )}
              </span>
              {h.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
