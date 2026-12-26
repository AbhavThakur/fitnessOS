import React from "react";
import { SIGNAL_COLORS } from "../data/defaults";
import { SmoothTrendChart } from "./Charts";

const STATUS_LABELS = {
  good: "Good",
  ok: "Normal",
  watch: "Watch",
  learning: "Learning",
};

const HELP = {
  sleep: "Most adults recover best with 7 hours or more.",
  rhr: "Lower than your normal usually means rested. A jump of 4 or more is worth an easier day.",
  hrv: "Higher than your normal usually means recovered. Look at the trend, not one day.",
  training:
    "Big jumps in training time are when niggles tend to start. Build up gradually.",
};

export function RecoveryPanel({ signals }) {
  if (signals.length === 0) {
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
      {signals.map((s) => (
        <div key={s.key} className="card stack-sm">
          <div className="row-between">
            <h3>{s.label}</h3>
            <span className="badge" style={{ color: SIGNAL_COLORS[s.status] }}>
              {STATUS_LABELS[s.status]}
            </span>
          </div>
          <div className="row-wrap" style={{ alignItems: "baseline", gap: 10 }}>
            <span className="kpi-num-md">{s.value}</span>
            <span className="small muted">
              {s.normal ? `Your normal: ${s.normal}` : "Learning your normal"}
              {s.isToday ? "" : " • yesterday"}
            </span>
          </div>
          <p className="small secondary">
            {s.text}. {HELP[s.key]}
          </p>
          {s.points.length > 1 && (
            <SmoothTrendChart
              data={s.points.slice(-30).map((p) => ({
                label: p.date.slice(5),
                value:
                  s.key === "sleep"
                    ? Math.round((p.value / 60) * 10) / 10
                    : p.value,
              }))}
              unit={s.key === "sleep" ? "h" : ""}
              color="#38bdf8"
            />
          )}
        </div>
      ))}
      <p className="tiny muted">
        These are fitness hints, not medical advice. For heart rate zones and
        detailed workout charts, open{" "}
        <a
          href="https://intervals.icu/fitness"
          target="_blank"
          rel="noreferrer"
          style={{ color: "var(--teal)" }}
        >
          Intervals.icu
        </a>
        .
      </p>
    </div>
  );
}
