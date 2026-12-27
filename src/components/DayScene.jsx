import React from "react";
import { Play } from "lucide-react";
import { bodySpot } from "../lib/figure";
import { Athlete } from "./Athlete";
import { Backdrop, Ground } from "./Backdrop";

const STAGE = [400, 460];
const pct = (value, axis) => `${(value / STAGE[axis]) * 100}%`;

/** The heart note sits right of the body, the others left, never on top of each other. */
function placePins(place, pins) {
  let lowestLeft = -Infinity;
  return pins.map((pin) => {
    const [x, y] = bodySpot(place, pin.spot);
    const isRight = pin.spot === "heart";
    const labelY = isRight ? y : Math.max(y, lowestLeft + 112);
    if (!isRight) lowestLeft = labelY;
    return { ...pin, x, y, isRight, labelX: isRight ? 338 : 62, labelY };
  });
}

function sunCaption(change) {
  if (change == null) return "readiness out of 100";
  if (change === 0) return "readiness, same as your usual";
  return `readiness, ${Math.abs(change)} ${change > 0 ? "above" : "below"} your usual`;
}

/** The score is the sun: low on the left when you need rest, overhead when you are ready. */
function Sun({ score, change, isPast }) {
  if (score == null)
    return (
      <p className="scene-nosun">
        {isPast
          ? "No readiness score that day."
          : "No readiness score yet. Wear your watch to bed and it rises here."}
      </p>
    );
  const angle = (score / 100) * (Math.PI / 2);
  return (
    <div
      className="scene-arc"
      role="img"
      aria-label={`Readiness ${score} out of 100`}
    >
      <div
        className="scene-sun"
        style={{
          "--x": 1 - Math.cos(angle),
          "--y": 0.18 + 0.82 * Math.sin(angle),
        }}
      >
        <span className="scene-score">{score}</span>
        <span className="scene-sun-note">{sunCaption(change)}</span>
      </div>
    </div>
  );
}

export function DayScene({
  place,
  air,
  score,
  change,
  title,
  text,
  pins,
  muscles,
  action,
  isPast,
  onDetails,
  onCustomise,
}) {
  const placed = placePins(place, pins);
  return (
    <section className="scene" data-place={place} data-air={air}>
      <div className="scene-view">
        {air === "night" && <div className="scene-stars" aria-hidden="true" />}
        <Sun score={score} change={change} isPast={isPast} />
        <Backdrop place={place} />
      </div>
      <Ground place={place} />

      <div className="scene-stage">
        <Athlete place={place} muscles={muscles.map((m) => m.name)} />
        <svg
          className="scene-leads"
          viewBox={`0 0 ${STAGE.join(" ")}`}
          aria-hidden="true"
        >
          {placed.map((p) => (
            <g key={p.spot}>
              <path
                d={`M${p.labelX} ${p.labelY}L${p.x} ${p.y}`}
                pathLength="1"
              />
              <circle cx={p.x} cy={p.y} r="6" />
            </g>
          ))}
        </svg>
        <ul
          className="scene-pins"
          aria-label={isPast ? "Your body that day" : "Your body today"}
        >
          {placed.map((p) => (
            <li
              key={p.spot}
              data-status={p.status}
              style={{
                top: pct(p.labelY, 1),
                [p.isRight ? "left" : "right"]: pct(
                  p.isRight ? p.labelX : STAGE[0] - p.labelX,
                  0,
                ),
              }}
            >
              <strong>{p.value}</strong>
              <span>{p.note}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="scene-words">
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="scene-actions">
          {action && (
            <button
              type="button"
              className={action.isMain ? "scene-go" : "scene-go quiet"}
              onClick={action.run}
            >
              <Play size={16} fill="currentColor" /> {action.label}
            </button>
          )}
          <button type="button" className="scene-link" onClick={onCustomise}>
            Change look
          </button>
          <button type="button" className="scene-link" onClick={onDetails}>
            See your recovery
          </button>
        </div>
      </div>
    </section>
  );
}
