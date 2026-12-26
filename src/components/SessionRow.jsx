import React from "react";
import { ChevronRight } from "lucide-react";
import { getActivityMeta } from "../data/defaults";
import { formatDuration } from "../lib/metrics";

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

export function SessionRow({ entry, customTypes, onOpen }) {
  const meta = getActivityMeta(
    entry.kind === "gym" ? "gym" : entry.raw.activity_type,
    customTypes,
  );
  const date = new Date(entry.started_at);

  return (
    <button
      type="button"
      className="session-row"
      style={{ "--sport": meta.color }}
      onClick={() => onOpen(entry)}
    >
      <span className="session-icon">{meta.emoji}</span>
      <span className="session-body">
        <span className="session-title">{entry.title}</span>
        <span className="tiny muted">
          {[
            date.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            }),
            ...describe(entry),
          ].join(" • ")}
        </span>
      </span>
      <span className="session-time">{formatDuration(entry.duration_sec)}</span>
      <ChevronRight size={16} color="var(--text-muted)" />
    </button>
  );
}
