import React from "react";
import { ChevronRight, Pencil, Trash2 } from "lucide-react";
import { getActivityMeta } from "../data/defaults";
import { formatDuration } from "../lib/metrics";
import { Art } from "./Art";

function describe(entry) {
  const r = entry.raw;
  if (entry.kind === "gym") {
    const sets = r.working_sets ?? r.total_sets;
    return [
      `${sets} ${sets === 1 ? "set" : "sets"}`,
      `${Number(r.total_volume_kg || 0).toLocaleString()} kg`,
    ];
  }
  return [
    r.distance_km && `${r.distance_km} km`,
    r.elevation_gain_m && `+${r.elevation_gain_m} m`,
    r.avg_hr && `${r.avg_hr} bpm`,
    r.metadata?.score && `Score ${r.metadata.score}`,
  ].filter(Boolean);
}

export function SessionRow({ entry, customTypes, onOpen, onEdit, onDelete }) {
  const meta = getActivityMeta(
    entry.kind === "gym" ? "gym" : entry.raw.activity_type,
    customTypes,
  );
  const date = new Date(entry.started_at);

  return (
    <div className="session-row" style={{ "--sport": meta.color }}>
      <button
        type="button"
        className="session-main"
        onClick={() => onOpen(entry)}
      >
        <span className="session-icon">
          <Art name={meta.key} />
        </span>
        <span className="session-body">
          <span className="session-title">{entry.title}</span>
          <span className="session-meta tiny muted">
            {date.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
            {describe(entry).map((text) => (
              <span key={text} className="metric-pill">
                {text}
              </span>
            ))}
          </span>
        </span>
        <span className="session-time">
          {formatDuration(entry.duration_sec)}
        </span>
        {!onDelete && <ChevronRight size={16} color="var(--text-muted)" />}
      </button>
      {onDelete && (
        <div className="session-actions desktop-only">
          {entry.kind !== "gym" && (
            <button
              type="button"
              className="btn btn-ghost btn-icon-sm"
              aria-label={`Edit ${entry.title}`}
              onClick={() => onEdit(entry)}
            >
              <Pencil size={14} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label={`Delete ${entry.title}`}
            onClick={() => onDelete(entry)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
