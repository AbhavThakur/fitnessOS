import React, { useState } from "react";
import { BodyFigure } from "./Athlete";

const ZONES = [
  { key: "trunk", label: "Middle" },
  { key: "left_arm", label: "Left arm" },
  { key: "right_arm", label: "Right arm" },
  { key: "left_leg", label: "Left leg" },
  { key: "right_leg", label: "Right leg" },
];

const LEVELS = [
  { label: "Lean", color: "var(--badminton)", upTo: 0.22 },
  { label: "In between", color: "var(--action)", upTo: 0.28 },
  { label: "Most fat to lose", color: "var(--trekking)", upTo: Infinity },
];

function readZone(segment) {
  const muscle = Number(segment?.muscle_kg) || 0;
  const fat = Number(segment?.fat_kg) || 0;
  const share = muscle + fat > 0 ? fat / (muscle + fat) : null;
  return {
    muscle,
    fat,
    share,
    level: share == null ? null : LEVELS.find((l) => share <= l.upTo),
  };
}

const gap = (a, b) => Math.abs(a.muscle - b.muscle).toFixed(1);

export function BodyMap({ segmental }) {
  const [active, setActive] = useState("trunk");
  const zones = Object.fromEntries(
    ZONES.map((z) => [z.key, readZone(segmental[z.key])]),
  );
  const paint = Object.fromEntries(
    ZONES.map(({ key }) => {
      const color = zones[key].level?.color || "var(--text-muted)";
      return [
        key,
        key === active
          ? color
          : `color-mix(in srgb, ${color} 42%, var(--bg-card))`,
      ];
    }),
  );
  const { muscle, fat, share, level } = zones[active];
  const arms = gap(zones.left_arm, zones.right_arm);
  const legs = gap(zones.left_leg, zones.right_leg);
  const isEven = Number(arms) <= 0.2 && Number(legs) <= 0.2;

  return (
    <div className="body-map">
      <BodyFigure paint={paint} onSelect={setActive} />
      <div className="card-stack">
        <div className="row-wrap" role="group" aria-label="Body part">
          {ZONES.map((z) => (
            <button
              key={z.key}
              type="button"
              className={`chip ${active === z.key ? "active" : ""}`}
              aria-pressed={active === z.key}
              onClick={() => setActive(z.key)}
            >
              {z.label}
            </button>
          ))}
        </div>

        <div className="body-map-values">
          <div>
            <strong>{muscle} kg</strong>
            <span>muscle</span>
          </div>
          <div>
            <strong>{fat} kg</strong>
            <span>fat</span>
          </div>
        </div>
        {share != null && (
          <div
            className="body-map-split"
            style={{ "--level": level.color }}
            role="img"
            aria-label={`${Math.round((1 - share) * 100)}% muscle, ${Math.round(share * 100)}% fat`}
          >
            <span style={{ width: `${(1 - share) * 100}%` }} />
          </div>
        )}

        <p>
          Your arms differ by {arms} kg of muscle and your legs by {legs} kg.{" "}
          {isEven
            ? "Left and right are well balanced."
            : "Train one side at a time to even them out."}
        </p>
        <div className="row-wrap small" style={{ gap: 14 }}>
          {LEVELS.map((l) => (
            <span key={l.label} className="row" style={{ gap: 6 }}>
              <span className="legend-dot" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
