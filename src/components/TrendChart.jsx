import React, { lazy, Suspense, useMemo, useState } from "react";
import { buildTrend, TREND_METRICS } from "../lib/trends";
import { Segmented } from "./Segmented";
import { Skeleton } from "./Skeleton";

const DailyTrendChart = lazy(() =>
  import("./Charts").then((m) => ({ default: m.DailyTrendChart })),
);

const RANGES = [7, 30, 90].map((days) => ({ key: days, label: `${days}D` }));

export function TrendChart({
  telemetry,
  workoutSessions,
  activities,
  scores,
  onConnect,
}) {
  const [metric, setMetric] = useState("readiness");
  const [days, setDays] = useState(30);
  const meta = TREND_METRICS[metric];
  const trend = useMemo(
    () =>
      buildTrend({
        metric,
        days,
        telemetry,
        workoutSessions,
        activities,
        scores,
      }),
    [metric, days, telemetry, workoutSessions, activities, scores],
  );

  const direction = Math.sign(trend.change || 0) * meta.better;
  const tone = direction > 0 ? "good" : direction < 0 ? "bad" : "muted";

  return (
    <section className="card card-stack">
      <div className="trend-head">
        <div>
          <h3>Your trend</h3>
          <div className="trend-value" style={{ marginTop: 8 }}>
            {trend.summary == null ? "–" : meta.format(trend.summary)}
          </div>
          <div className="small muted">
            {meta.isTotal ? "in total" : "on average"}
            {trend.change != null && (
              <>
                {", "}
                <span className={`delta ${tone}`}>
                  {meta.format(Math.abs(trend.change))}{" "}
                  {trend.change >= 0 ? "more" : "less"}
                </span>{" "}
                than the {days} days before
              </>
            )}
          </div>
        </div>
        <Segmented
          compact
          label="Time range"
          options={RANGES}
          value={days}
          onChange={setDays}
        />
      </div>

      <div className="quick-row" role="group" aria-label="What to show">
        {Object.entries(TREND_METRICS).map(([key, m]) => (
          <button
            key={key}
            type="button"
            className={`chip ${metric === key ? "active" : ""}`}
            aria-pressed={metric === key}
            onClick={() => setMetric(key)}
          >
            {m.label}
          </button>
        ))}
      </div>

      {trend.recorded === 0 ? (
        <div className="empty-state">
          <p className="small muted">
            Nothing recorded in these {days} days. Connect your watch and wear
            it to bed to fill this in.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onConnect}
          >
            Watch settings
          </button>
        </div>
      ) : (
        <Suspense fallback={<Skeleton height={220} />}>
          <DailyTrendChart
            points={trend.points}
            color={meta.color}
            name={meta.label}
            format={meta.format}
            isBar={Boolean(meta.isTotal)}
          />
        </Suspense>
      )}

      {trend.recorded > 0 && trend.recorded < days * 0.7 && (
        <p className="tiny muted">
          Only {trend.recorded} of {days} days have data so far, so read this as
          a first impression.
        </p>
      )}
    </section>
  );
}
