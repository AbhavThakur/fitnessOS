import React from "react";
import { Trophy, Crosshair } from "lucide-react";
import { getActivityMeta } from "../data/defaults";

export function WeekCard({ weekGrid, review, customTypes }) {
  return (
    <div className="card card-tight stack-sm">
      <h3>This week</h3>

      <div className="week-grid">
        {weekGrid.map((d) => {
          const colors = d.types.map(
            (t) => getActivityMeta(t, customTypes).color,
          );
          return (
            <div key={d.iso} className={`week-day ${d.isToday ? "today" : ""}`}>
              <span className="tiny muted">{d.dayLabel[0]}</span>
              <div className="week-bar">
                <span
                  style={{
                    height: `${Math.min(100, d.minutes)}%`,
                    background: colors[0]
                      ? `linear-gradient(${colors[0]} 50%, ${colors[1] || colors[0]} 50%)`
                      : "transparent",
                  }}
                />
              </div>
              <span
                className="tiny"
                style={{
                  fontWeight: 700,
                  color: d.count > 0 ? "var(--text)" : "var(--text-muted)",
                }}
              >
                {d.dayNum}
              </span>
            </div>
          );
        })}
      </div>

      {review && (
        <>
          <div className="eyebrow">{review.title}</div>
          <div className="review-stats">
            {review.stats.map((s) => (
              <div key={s.label}>
                <div className="tiny muted">{s.label}</div>
                <div className="signal-value">{s.value}</div>
                <div className="tiny muted">
                  {s.change === 0
                    ? "Same as the week before"
                    : `${s.changeText} ${s.change > 0 ? "more" : "less"} than the week before`}
                </div>
              </div>
            ))}
          </div>
          {review.win && (
            <div className="row small" style={{ alignItems: "flex-start" }}>
              <Trophy size={15} color="var(--accent)" className="line-icon" />
              <span>{review.win}</span>
            </div>
          )}
          <div className="row small" style={{ alignItems: "flex-start" }}>
            <Crosshair size={15} color="var(--sky)" className="line-icon" />
            <span>
              <strong>Focus:</strong> {review.focus}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
