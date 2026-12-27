import React from "react";
import { ArrowRight, Moon, HeartPulse, Activity, Timer } from "lucide-react";
import { SIGNAL_COLORS } from "../data/defaults";
import { Sparkline } from "./Sparkline";

const ICONS = {
  sleep: Moon,
  rhr: HeartPulse,
  hrv: Activity,
  training: Timer,
};

const LABELS = {
  sleep: "Sleep",
  rhr: "Resting pulse",
  hrv: "Heart variability",
  training: "7-day training",
};

export function BodySignals({ signals, onNavigate }) {
  if (signals.length === 0)
    return (
      <div className="empty-state">
        <p className="small muted">
          No watch data for this day. Connect Intervals.icu to see sleep, heart
          rate and workouts here.
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onNavigate("goals", "settings")}
        >
          Watch settings
        </button>
      </div>
    );

  return (
    <div className="stack-sm">
      <div className="row-between">
        <span className="small muted">
          {signals.some((s) => s.key === "sleep")
            ? "Compared with your own normal"
            : "Sleep was not recorded, so the score assumes a usual night"}
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onNavigate("progress", "recovery")}
        >
          Details <ArrowRight size={13} />
        </button>
      </div>
      <div className="signal-grid">
        {signals.map((s) => {
          const Icon = ICONS[s.key];
          const color = SIGNAL_COLORS[s.status];
          return (
            <div
              key={s.key}
              className="signal-tile"
              style={{ "--signal": color }}
            >
              <div className="signal-label">
                <Icon size={13} />
                {LABELS[s.key]}
              </div>
              <div className="signal-value">{s.value}</div>
              <div className="tiny muted">
                {s.normal ? `Normal ${s.normal}` : "Learning your normal"}
                {s.isToday ? "" : ", from the day before"}
              </div>
              {s.points.length > 2 && (
                <Sparkline
                  values={s.points.slice(-14).map((p) => p.value)}
                  color={color}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
