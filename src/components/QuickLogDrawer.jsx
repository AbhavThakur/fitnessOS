import React from "react";
import { X } from "lucide-react";
import { Modal } from "./Modal";

/** Picks what to log, then opens the form that already exists for it. */
export function QuickLogDrawer({
  workoutLabel,
  onStartWorkout,
  onLogActivity,
  onLogBody,
  onClose,
}) {
  const options = [
    { emoji: "🏋️", label: workoutLabel, run: onStartWorkout },
    { emoji: "🏸", label: "Badminton", run: () => onLogActivity("badminton") },
    { emoji: "🥾", label: "Trek", run: () => onLogActivity("trekking") },
    { emoji: "🏃", label: "Run", run: () => onLogActivity("running") },
    { emoji: "⚖️", label: "Weigh-in", run: () => onLogBody("weigh_in") },
    { emoji: "📋", label: "Full body scan", run: () => onLogBody("full_scan") },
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
            onClick={() => {
              onClose();
              o.run();
            }}
          >
            <span className="log-icon" aria-hidden="true">
              {o.emoji}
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
