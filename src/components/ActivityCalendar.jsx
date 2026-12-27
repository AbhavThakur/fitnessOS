import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getActivityMeta } from "../data/defaults";
import { buildMonthCalendar, formatDuration } from "../lib/metrics";

export function ActivityCalendar({
  entries,
  customTypes,
  weekStartsOn,
  selectedDay,
  onSelectDay,
}) {
  const [month, setMonth] = useState(() => new Date());
  const days = buildMonthCalendar(entries, month, { weekStartsOn });
  const active = days.filter((d) => d.inMonth && d.minutes > 0);
  const minutes = active.reduce((sum, d) => sum + d.minutes, 0);
  const types = [...new Set(active.flatMap((d) => d.types))];
  const now = new Date();
  const isThisMonth =
    month.getMonth() === now.getMonth() &&
    month.getFullYear() === now.getFullYear();

  const move = (step) => {
    onSelectDay(null);
    setMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
  };

  return (
    <div className="card card-tight stack-sm">
      <div className="row-between">
        <div>
          <h3>
            {month.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </h3>
          <div className="tiny muted">
            {active.length} active {active.length === 1 ? "day" : "days"} •{" "}
            {formatDuration(minutes * 60)} of training
          </div>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            onClick={() => move(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            onClick={() => move(1)}
            disabled={isThisMonth}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {days.slice(0, 7).map((d) => (
          <span key={d.key} className="tiny muted calendar-head">
            {d.key.slice(0, 1)}
          </span>
        ))}
        {days.map((d) => {
          const colors = d.types.map(
            (t) => getActivityMeta(t, customTypes).color,
          );
          return (
            <button
              key={d.key}
              type="button"
              className={`calendar-day ${d.inMonth ? "" : "outside"} ${d.isToday ? "today" : ""} ${selectedDay === d.key ? "selected" : ""}`}
              style={
                colors.length > 0
                  ? {
                      background: `linear-gradient(135deg, ${colors[0]} 50%, ${colors[1] || colors[0]} 50%)`,
                      color: "var(--on-sport)",
                    }
                  : undefined
              }
              disabled={d.types.length === 0}
              aria-label={`${d.key}, ${d.minutes > 0 ? formatDuration(d.minutes * 60) : "no training"}`}
              onClick={() => onSelectDay(selectedDay === d.key ? null : d.key)}
            >
              {d.dayNum}
            </button>
          );
        })}
      </div>

      {types.length > 0 && (
        <div className="row-wrap tiny muted" style={{ gap: 12 }}>
          {types.map((t) => {
            const meta = getActivityMeta(t, customTypes);
            return (
              <span key={t} className="row" style={{ gap: 5 }}>
                <span
                  className="legend-dot"
                  style={{ background: meta.color }}
                />
                {meta.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
