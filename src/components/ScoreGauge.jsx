import React from "react";
import { motion } from "framer-motion";
import { Play } from "lucide-react";
import { scoreBand } from "../lib/score";
import { BodySignals } from "./BodySignals";

const SIZE = 216;
const RADIUS = 92;
const CIRCLE = 2 * Math.PI * RADIUS;
const ARC = CIRCLE * 0.75;

function Gauge({ score, band }) {
  const ring = {
    cx: SIZE / 2,
    cy: SIZE / 2,
    r: RADIUS,
    fill: "none",
    strokeWidth: 14,
    strokeLinecap: "round",
    strokeDasharray: `${ARC} ${CIRCLE}`,
    transform: `rotate(135 ${SIZE / 2} ${SIZE / 2})`,
  };
  return (
    <div
      className="score-gauge"
      role="img"
      aria-label={
        score == null
          ? "No readiness score"
          : `Readiness ${score} out of 100, ${band.label}`
      }
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <circle {...ring} stroke="rgb(var(--tint) / 0.08)" />
        {score != null && (
          <motion.circle
            {...ring}
            className="score-arc"
            stroke={band.color}
            initial={{ strokeDashoffset: ARC }}
            animate={{ strokeDashoffset: ARC * (1 - score / 100) }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
      </svg>
      <div className="score-center" aria-hidden="true">
        <span className="tiny muted">Readiness</span>
        <span className="score-number">{score ?? "–"}</span>
        <span className="score-band">{band.label}</span>
      </div>
    </div>
  );
}

export function ScoreGauge({
  score,
  change,
  signals,
  title,
  text,
  reason,
  action,
  onNavigate,
}) {
  const band = scoreBand(score);
  return (
    <section
      className="card card-stack score-card"
      style={{ "--score": band.color }}
    >
      <div className="score-main">
        <Gauge score={score} band={band} />
        <div className="stack-sm">
          {change != null && (
            <div
              className={`delta ${change > 0 ? "good" : change < 0 ? "" : "muted"}`}
            >
              {change === 0
                ? "Same as your last 7 days"
                : `${change > 0 ? "+" : "−"}${Math.abs(change)} points against your last 7 days`}
            </div>
          )}
          <h1 className="score-title">{title}</h1>
          <p className="score-text">{text}</p>
          {reason && <p className="small muted">{reason}</p>}
          {action && (
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                className={`btn ${action.isMain ? "btn-primary" : "btn-secondary"}`}
                onClick={action.run}
              >
                <Play size={15} fill="currentColor" /> {action.label}
              </button>
            </div>
          )}
        </div>
      </div>
      <BodySignals signals={signals} onNavigate={onNavigate} />
    </section>
  );
}
