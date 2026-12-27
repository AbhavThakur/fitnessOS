import React from "react";
import { X } from "lucide-react";
import { Modal } from "./Modal";
import { Art } from "./Art";

const PAINT = { scale: "var(--teal)", scan: "var(--custom)" };

/** Picks what to log, then opens the form that already exists for it. */
export function QuickLogDrawer({
  workoutLabel,
  onStartWorkout,
  onLogActivity,
  onLogBody,
  onClose,
}) {
  const options = [
    { art: "gym", label: workoutLabel, run: onStartWorkout },
    { art: "walking", label: "Walk", run: () => onLogActivity("walking") },
    {
      art: "badminton",
      label: "Badminton",
      run: () => onLogActivity("badminton"),
    },
    { art: "trekking", label: "Trek", run: () => onLogActivity("trekking") },
    { art: "running", label: "Run", run: () => onLogActivity("running") },
    { art: "scale", label: "Weigh-in", run: () => onLogBody("weigh_in") },
    { art: "scan", label: "Full body scan", run: () => onLogBody("full_scan") },
  ];

  return (
    <Modal label="Quick log" onClose={onClose} className="stack drawer">
      <div className="row-between">
        <div>
          <h2>Quick log</h2>
          <div className="small muted">What did you do?</div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>
      <div className="log-grid">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            className="log-option"
            style={{ "--sport": PAINT[o.art] || `var(--${o.art})` }}
            onClick={() => {
              onClose();
              o.run();
            }}
          >
            <span className="log-icon" aria-hidden="true">
              <Art name={o.art} />
            </span>
            {o.label}
          </button>
        ))}
      </div>
      <p className="small muted">
        Workouts from your watch arrive on their own, so you only need to log
        what it missed.
      </p>
    </Modal>
  );
}
