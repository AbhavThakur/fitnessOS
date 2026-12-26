import React, { useEffect, useState } from "react";
import { Edit3, Trash2, X } from "lucide-react";
import { getActivityMeta } from "../data/defaults";
import { routeToSvgPoints } from "../lib/gpx";
import {
  compareToUsual,
  findWatchGym,
  formatDuration,
  getIntervalsId,
  summarizeEffort,
} from "../lib/metrics";
import { intervalsActivityDetail } from "../lib/supabase";
import { HeartRateChart } from "./Charts";

const EFFORT_COLORS = {
  Easy: "#38bdf8",
  Moderate: "#ffb82e",
  Hard: "#fb7185",
};

function groupSets(sets) {
  const groups = new Map();
  for (const s of sets) {
    if (!groups.has(s.exercise_name)) groups.set(s.exercise_name, []);
    groups.get(s.exercise_name).push(s);
  }
  return [...groups.entries()];
}

export function ActivityDetailModal({
  item,
  kind,
  activities,
  workoutSets,
  customTypes,
  onEdit,
  onDelete,
  onClose,
}) {
  const isGymLog = kind === "gym";
  const watch = isGymLog ? findWatchGym(item, activities) : item;
  const intervalsId = getIntervalsId(watch);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!intervalsId) return undefined;
    let cancelled = false;
    intervalsActivityDetail(intervalsId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [intervalsId]);

  const meta = getActivityMeta(
    isGymLog ? "gym" : item.activity_type,
    customTypes,
  );
  const sets = isGymLog
    ? workoutSets
        .filter((s) => s.session_id === item.id)
        .sort((a, b) => new Date(a.completed_at) - new Date(b.completed_at))
    : [];
  const usual = isGymLog ? null : compareToUsual(item, activities);
  const effort = summarizeEffort(detail?.zones);
  const route = item.route_points || detail?.route;
  const svgRoute = route ? routeToSvgPoints(route, 320, 130, 10) : null;

  const stats = [
    ["Time", formatDuration(item.duration_sec)],
    isGymLog && ["Working sets", item.working_sets ?? item.total_sets],
    isGymLog && [
      "Volume",
      `${Number(item.total_volume_kg || 0).toLocaleString()} kg`,
    ],
    item.distance_km && ["Distance", `${item.distance_km} km`],
    item.distance_km &&
      detail?.avg_speed_kmh && ["Avg speed", `${detail.avg_speed_kmh} km/h`],
    item.elevation_gain_m && ["Climb", `${item.elevation_gain_m} m`],
    watch?.avg_hr && ["Avg heart rate", `${watch.avg_hr} bpm`],
    watch?.peak_hr && ["Peak heart rate", `${watch.peak_hr} bpm`],
    watch?.calories && [
      "Calories",
      `${Number(watch.calories).toLocaleString()} kcal`,
    ],
    detail?.training_load && ["Training load", detail.training_load],
    detail?.hr_drop && ["Drop in 1 min", `${detail.hr_drop} bpm`],
    item.metadata?.opponent && ["Opponent", item.metadata.opponent],
    item.metadata?.score && ["Score", item.metadata.score],
    item.metadata?.result && ["Result", item.metadata.result],
  ].filter(Boolean);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel detail-panel stack"
        style={{ "--sport": meta.color }}
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between">
          <div className="row" style={{ minWidth: 0 }}>
            <div
              className="icon-tile"
              style={{
                background: `${meta.color}18`,
                borderColor: `${meta.color}40`,
              }}
            >
              {meta.emoji}
            </div>
            <div style={{ minWidth: 0 }}>
              <h3>{item.title}</h3>
              <div className="tiny muted">
                {new Date(item.started_at).toLocaleString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="detail-stats">
          {stats.map(([label, value]) => (
            <div key={label} className="stat-box">
              <div className="tiny muted">{label}</div>
              <div style={{ fontWeight: 700, marginTop: 3 }}>{value}</div>
            </div>
          ))}
        </div>

        {usual && (
          <p className="small secondary">
            {usual.text}{" "}
            <span className="muted">
              Compared with your last {usual.count} {meta.label.toLowerCase()}{" "}
              sessions.
            </span>
          </p>
        )}

        {intervalsId && !detail && !error && (
          <p className="small muted">Loading heart rate…</p>
        )}
        {error && (
          <p className="small muted">Could not load heart rate: {error}</p>
        )}
        {detail && detail.heart_rate.length < 2 && !effort && (
          <p className="small muted">
            The watch did not record a heart rate chart for this one.
          </p>
        )}

        {detail?.heart_rate.length > 1 && (
          <div>
            <h4>Heart rate</h4>
            <HeartRateChart data={detail.heart_rate} />
          </div>
        )}

        {effort && (
          <div className="stack-sm">
            <h4>How hard it was</h4>
            <p className="small secondary">{effort.text}</p>
            {effort.levels.map((level) => (
              <div key={level.label}>
                <div className="row-between small" style={{ marginBottom: 5 }}>
                  <span>
                    {level.label}{" "}
                    <span className="tiny muted">{level.range}</span>
                  </span>
                  <span className="mono">
                    {Math.round(level.sec / 60)} min • {level.pct}%
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${level.pct}%`,
                      background: EFFORT_COLORS[level.label],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {svgRoute && (
          <div>
            <h4>Route</h4>
            <svg
              viewBox="0 0 320 130"
              style={{ width: "100%", height: 150, display: "block" }}
            >
              <polyline
                points={svgRoute}
                fill="none"
                stroke="#14b8a6"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        )}

        {sets.length > 0 && (
          <div className="stack-sm">
            <h4>Exercises</h4>
            {groupSets(sets).map(([name, rows]) => (
              <div key={name}>
                <div className="small" style={{ fontWeight: 600 }}>
                  {name}
                </div>
                <div className="tiny secondary mono">
                  {rows
                    .map(
                      (s) =>
                        `${s.is_warmup ? "Warm-up " : ""}${s.duration_sec ? `${s.duration_sec}s` : `${s.weight_kg} kg × ${s.reps}`}`,
                    )
                    .join(" • ")}
                </div>
              </div>
            ))}
          </div>
        )}

        {item.notes && <p className="small secondary">{item.notes}</p>}

        <div className="row" style={{ gap: 8 }}>
          {!isGymLog && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onEdit}
            >
              <Edit3 size={14} /> Edit
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onDelete}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>
    </div>
  );
}
