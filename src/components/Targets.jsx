import React from "react";
import { Check, Plus } from "lucide-react";
import { Art } from "./Art";

const plateHeight = (w) =>
  w.hit ? 100 : w.count > 0 ? 34 + (w.count / w.target) * 36 : 12;

function Barbell({ consistency, weekStreak }) {
  const { history, hitWeeks, trackedWeeks } = consistency;
  const target = history.at(-1)?.target;
  return (
    <section className="paint court barbell-panel">
      <div>
        <h2>
          {weekStreak > 0
            ? `${weekStreak} ${weekStreak === 1 ? "week" : "weeks"} in a row on target`
            : "Load the bar"}
        </h2>
        <p>
          {trackedWeeks > 0
            ? `Each full plate is a week with ${target} or more sessions. ${hitWeeks} of your ${trackedWeeks} weeks so far.`
            : "Reach your weekly target and a plate goes on the bar."}
        </p>
      </div>
      {history.length > 0 && (
        <div className="barbell">
          {history.map((w) => (
            <span
              key={w.label}
              className={w.hit ? "plate hit" : "plate"}
              style={{ height: `${plateHeight(w)}%` }}
              role="img"
              aria-label={`Week of ${w.label}: ${w.count} of ${w.target} sessions`}
              title={`Week of ${w.label}: ${w.count} of ${w.target} sessions`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function Target({ target: t }) {
  const isDone = t.pct >= 100;
  const slots = Math.max(t.target, t.current);
  return (
    <article className="target" style={{ "--sport": t.color }}>
      {t.isCount && slots <= 7 ? (
        <div className="target-tokens" aria-hidden="true">
          {Array.from({ length: slots }, (_, i) => (
            <span key={i} className={i < t.current ? "on" : ""}>
              <Art name={t.art} />
            </span>
          ))}
        </div>
      ) : (
        <div className="target-track" aria-hidden="true">
          <span style={{ width: `${t.pct}%` }} />
        </div>
      )}
      <strong className="target-value">
        {t.current}
        <span> of {t.target}</span>
      </strong>
      <span className="target-label">
        {isDone && <Check size={16} strokeWidth={3} />}
        {t.label} {t.period}
      </span>
    </article>
  );
}

/** Sport targets as painted tiles, next to the weeks on target as a barbell. */
export function Targets({ targets, consistency, weekStreak, onAddGoal }) {
  return (
    <div className="target-row" style={{ "--tiles": targets.length || 1 }}>
      {targets.map((t) => (
        <Target key={t.key} target={t} />
      ))}
      {targets.length === 0 && (
        <button type="button" className="target empty" onClick={onAddGoal}>
          <Plus size={26} />
          <span className="target-label">Set your first weekly target</span>
        </button>
      )}
      <Barbell consistency={consistency} weekStreak={weekStreak} />
    </div>
  );
}
