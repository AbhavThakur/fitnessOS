import React, { useState } from "react";
import { X } from "lucide-react";
import { calculatePlates } from "../lib/metrics";
import { Modal } from "./Modal";

const PLATE_COLORS = {
  25: { bg: "#dc2626", text: "#fff" },
  20: { bg: "#2563eb", text: "#fff" },
  15: { bg: "#eab308", text: "#090b10" },
  10: { bg: "#16a34a", text: "#fff" },
  5: { bg: "#e5e7eb", text: "#090b10" },
  2.5: { bg: "#334155", text: "#fff" },
  1.25: { bg: "#64748b", text: "#fff" },
};

export function PlateCalcSheet({ open, initialWeight = 60, onClose }) {
  const [target, setTarget] = useState(initialWeight || 60);
  const [bar, setBar] = useState(20);

  if (!open) return null;

  const { perSide, breakdown, remainder } = calculatePlates(target, bar);

  return (
    <Modal
      label="Barbell plate calculator"
      onClose={onClose}
      style={{ maxWidth: 460 }}
    >
      <div className="row-between">
        <div>
          <h3>Barbell Plate Calculator</h3>
          <div className="small muted">Standard kg plates per side</div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          aria-label="2.5 kg less"
          onClick={() => setTarget((v) => Math.max(bar, v - 2.5))}
        >
          −
        </button>
        <input
          type="number"
          inputMode="decimal"
          aria-label="Target weight in kg"
          className="input mono"
          step="2.5"
          min={bar}
          value={target}
          onChange={(e) => setTarget(Number(e.target.value) || 0)}
          style={{ textAlign: "center", fontSize: "1.35rem", fontWeight: 700 }}
        />
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          aria-label="2.5 kg more"
          onClick={() => setTarget((v) => v + 2.5)}
        >
          +
        </button>
      </div>

      <div className="segmented">
        <button
          type="button"
          className={bar === 20 ? "active" : ""}
          onClick={() => setBar(20)}
        >
          20 kg Bar
        </button>
        <button
          type="button"
          className={bar === 15 ? "active" : ""}
          onClick={() => setBar(15)}
        >
          15 kg Bar
        </button>
      </div>

      <div className="row-wrap">
        {[40, 50, 60, 70, 80, 100, 120].map((w) => (
          <button
            key={w}
            type="button"
            className={`chip ${target === w ? "active" : ""}`}
            onClick={() => setTarget(w)}
          >
            {w} kg
          </button>
        ))}
      </div>

      <div className="card card-tight" style={{ background: "#0c0f16" }}>
        <div className="row-between" style={{ marginBottom: 12 }}>
          <span className="eyebrow">Load per side</span>
          <span
            className="mono"
            style={{
              color: "var(--accent)",
              fontWeight: 700,
              fontSize: "1.2rem",
            }}
          >
            {perSide} kg
          </span>
        </div>

        <div
          className="row"
          style={{ justifyContent: "center", minHeight: 92, gap: 4 }}
        >
          <div
            style={{
              width: 32,
              height: 14,
              background: "#475569",
              borderRadius: 2,
            }}
          />
          <div
            style={{
              width: 10,
              height: 42,
              background: "#64748b",
              borderRadius: 2,
            }}
          />
          {breakdown.length === 0 ? (
            <span className="small muted" style={{ marginLeft: 8 }}>
              Empty bar
            </span>
          ) : (
            breakdown.map((p, idx) => {
              const c = PLATE_COLORS[p] || { bg: "#64748b", text: "#fff" };
              const h = Math.min(84, Math.max(30, p * 3.1));
              return (
                <div
                  key={idx}
                  style={{
                    width: 22,
                    height: h,
                    background: c.bg,
                    color: c.text,
                    borderRadius: 4,
                    display: "grid",
                    placeItems: "center",
                    fontSize: 10,
                    fontWeight: 800,
                    writingMode: "vertical-rl",
                  }}
                >
                  {p}
                </div>
              );
            })
          )}
          <div
            style={{
              width: 22,
              height: 12,
              background: "#334155",
              borderRadius: 2,
            }}
          />
        </div>

        {remainder > 0 && (
          <div
            className="tiny muted"
            style={{ marginTop: 8, textAlign: "center" }}
          >
            Nearest match leaves {remainder} kg/side (no plate smaller than 1.25
            kg).
          </div>
        )}
      </div>
    </Modal>
  );
}
