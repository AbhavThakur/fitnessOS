import React from "react";
import { getActivityMeta } from "../data/defaults";
import { formatDuration } from "../lib/metrics";
import { Art } from "./Art";

/** Seven columns, as tall as the time trained and painted in the colour of the sport. */
export function WeekBoard({
  weekGrid,
  selectedKey,
  todayKey,
  onSelectDay,
  review,
  customTypes,
}) {
  const isThisWeek = weekGrid.some((d) => d.iso === todayKey);
  const peak = Math.max(90, ...weekGrid.map((d) => d.minutes));
  const total = weekGrid.reduce(
    (sum, d) => sum + Object.values(d.minutesByType).reduce((s, m) => s + m, 0),
    0,
  );

  return (
    <section>
      <div className="section-head">
        <h2>
          {isThisWeek
            ? "This week"
            : `Week of ${weekGrid[0].date.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`}
        </h2>
        <p>
          {total > 0
            ? `${formatDuration(total * 60)} of training. `
            : "No training yet. "}
          {isThisWeek && review?.win}
        </p>
      </div>

      <div className="week-board">
        {weekGrid.map((d) => {
          return (
            <button
              key={d.iso}
              type="button"
              className={`day-col ${d.iso === todayKey ? "today" : ""} ${d.iso === selectedKey ? "selected" : ""}`}
              disabled={d.iso > todayKey}
              aria-pressed={d.iso === selectedKey}
              aria-label={`${d.dayLabel} ${d.dayNum}, ${d.count > 0 ? formatDuration(d.minutes * 60) : "no training"}`}
              onClick={() => onSelectDay(d.iso)}
            >
              <span className="day-well">
                {d.count === 0 && d.iso < todayKey && (
                  <span className="day-rest">Rest</span>
                )}
                {d.count > 0 && (
                  <span
                    className="day-stack"
                    style={{ height: `${(d.minutes / peak) * 100}%` }}
                  >
                    {Object.entries(d.minutesByType).map(([type, minutes]) => {
                      const meta = getActivityMeta(type, customTypes);
                      return (
                        <span
                          key={type}
                          className="day-part"
                          style={{
                            "--sport": meta.color,
                            flexGrow: Math.max(1, minutes),
                          }}
                        >
                          <span className="day-emoji">
                            <Art name={meta.key} />
                          </span>
                          {formatDuration(minutes * 60)}
                        </span>
                      );
                    })}
                  </span>
                )}
              </span>
              <span className="day-name">
                {d.dayLabel} <strong>{d.dayNum}</strong>
              </span>
            </button>
          );
        })}
      </div>

      {isThisWeek && review && (
        <p className="week-focus">
          <strong>Next:</strong> {review.focus}
        </p>
      )}
    </section>
  );
}
