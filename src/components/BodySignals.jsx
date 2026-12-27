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

export function BodySignals({ signals, onNavigate }) {
  return (
    <div className="card card-tight stack-sm">
      <div className="row-between">
        <div>
          <h3>How your body is doing</h3>
          <div className="tiny muted">Compared with your own normal</div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            signals.length > 0
              ? onNavigate("progress", "recovery")
              : onNavigate("goals", "settings")
          }
        >
          {signals.length > 0 ? "Trends" : "Connect"} <ArrowRight size={13} />
        </button>
      </div>

      {signals.length === 0 ? (
        <p className="small muted">
          No recent watch data. Connect Intervals.icu in Goals → Settings to see
          sleep, heart rate and workouts here.
        </p>
      ) : (
        <div className="tile-grid">
          {signals.map((s) => {
            const Icon = ICONS[s.key];
            const color = SIGNAL_COLORS[s.status];
            return (
              <div
                key={s.key}
                className="signal-tile"
                style={{ "--signal": color }}
              >
                <div className="row tiny muted" style={{ gap: 6 }}>
                  <Icon size={13} color={color} style={{ flexShrink: 0 }} />
                  {s.label}
                </div>
                <div className="signal-value">{s.value}</div>
                <div className="tiny muted">
                  {s.normal ? `Normal ${s.normal}` : "Learning your normal"}
                  {s.isToday ? "" : " • yesterday"}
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
      )}
    </div>
  );
}
