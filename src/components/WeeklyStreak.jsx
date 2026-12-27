import React from "react";
import { Trophy, Crosshair, Flame } from "lucide-react";
import { getActivityMeta } from "../data/defaults";
import { formatDuration } from "../lib/metrics";

export function WeeklyStreak({
  weekGrid,
  selectedKey,
  todayKey,
  onSelectDay,
  consistency,
  weekStreak,
  review,
  customTypes,
}) {
  const isThisWeek = weekGrid.some((d) => d.iso === todayKey);
  return (
    <section className="card card-stack">
      <div className="row-between">
        <h3>{isThisWeek ? "This week" : `Week of ${weekGrid[0].dayNum}`}</h3>
        {weekStreak > 0 && (
          <span className="badge badge-accent mobile-only">
            <Flame size={13} /> {weekStreak}{" "}
            {weekStreak === 1 ? "week" : "weeks"} on target
          </span>
        )}
      </div>

      <div className="week-grid">
        {weekGrid.map((d) => {
          const colors = d.types.map(
            (t) => getActivityMeta(t, customTypes).color,
          );
          return (
            <button
              key={d.iso}
              type="button"
              className={`week-day ${d.iso === todayKey ? "today" : ""} ${d.iso === selectedKey ? "selected" : ""}`}
              disabled={d.iso > todayKey}
              aria-pressed={d.iso === selectedKey}
              aria-label={`${d.dayLabel} ${d.dayNum}, ${d.count > 0 ? formatDuration(d.minutes * 60) : "no training"}`}
              onClick={() => onSelectDay(d.iso)}
            >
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
            </button>
          );
        })}
      </div>

      {consistency.trackedWeeks > 0 && (
        <div className="stack-sm">
          <div className="row-between small">
            <span>Last 12 weeks</span>
            <span className="muted">
              {consistency.hitWeeks} of {consistency.trackedWeeks} on target
            </span>
          </div>
          <div className="weeks-strip">
            {consistency.history.map((w) => (
              <span
                key={w.label}
                className={w.hit ? "hit" : w.count > 0 ? "part" : ""}
                role="img"
                aria-label={`Week of ${w.label}: ${w.count} of ${w.target} sessions`}
                title={`Week of ${w.label}: ${w.count} of ${w.target} sessions`}
              />
            ))}
          </div>
        </div>
      )}

      {review && (
        <>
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
    </section>
  );
}
