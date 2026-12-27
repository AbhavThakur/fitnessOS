import React, { useState } from "react";
import { X } from "lucide-react";
import { Modal } from "./Modal";

function toLocalDateTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function BodyScanModal({
  open,
  initialScanType = "weigh_in",
  onSave,
  onClose,
}) {
  const [scanType, setScanType] = useState(initialScanType);
  const [measuredAt, setMeasuredAt] = useState(toLocalDateTime());
  const [weightKg, setWeightKg] = useState("");
  const [bodyFatPct, setBodyFatPct] = useState("");
  const [bodyFatKg, setBodyFatKg] = useState("");
  const [smmKg, setSmmKg] = useState("");
  const [ffmKg, setFfmKg] = useState("");
  const [visceralFat, setVisceralFat] = useState("");
  const [subqPct, setSubqPct] = useState("");
  const [whr, setWhr] = useState("");
  const [bmr, setBmr] = useState("");
  const [score, setScore] = useState("");
  const [bodyAge, setBodyAge] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!weightKg || Number(weightKg) <= 0) return;
    setSaving(true);
    try {
      await onSave({
        measured_at: new Date(measuredAt).toISOString(),
        scan_type: scanType,
        weight_kg: Number(weightKg),
        body_fat_pct: bodyFatPct,
        body_fat_kg: bodyFatKg,
        skeletal_muscle_kg: smmKg,
        fat_free_mass_kg: ffmKg,
        visceral_fat: visceralFat,
        subcutaneous_fat_pct: subqPct,
        whr,
        bmr_kcal: bmr,
        health_score: score,
        body_age: bodyAge,
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      label="Log body check-in"
      onClose={onClose}
      keepOnBackdrop
      className="stack drawer"
    >
      <div className="row-between">
        <div>
          <h3>Log Body Check-in</h3>
          <div className="small muted">
            Quick weigh-in or full BodyAnalyse / InBody scan
          </div>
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

      <div className="segmented">
        <button
          type="button"
          className={scanType === "weigh_in" ? "active" : ""}
          onClick={() => setScanType("weigh_in")}
        >
          Quick Weigh-in
        </button>
        <button
          type="button"
          className={scanType === "full_scan" ? "active" : ""}
          onClick={() => setScanType("full_scan")}
        >
          Full Body Scan
        </button>
      </div>

      <form onSubmit={handleSubmit} className="stack-sm">
        <div className="grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label className="label" htmlFor="bs-date">
              Date &amp; Time
            </label>
            <input
              id="bs-date"
              className="input"
              type="datetime-local"
              value={measuredAt}
              onChange={(e) => setMeasuredAt(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="bs-weight">
              Weight (kg) *
            </label>
            <input
              id="bs-weight"
              inputMode="decimal"
              className="input mono"
              type="number"
              step="0.1"
              min="25"
              max="300"
              placeholder="81.2"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              required
            />
          </div>
        </div>

        {scanType === "full_scan" && (
          <>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label className="label" htmlFor="bs-bfp">
                  Body Fat (%)
                </label>
                <input
                  id="bs-bfp"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.1"
                  placeholder="21.0"
                  value={bodyFatPct}
                  onChange={(e) => setBodyFatPct(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="bs-smm">
                  Skeletal Muscle (kg)
                </label>
                <input
                  id="bs-smm"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.1"
                  placeholder="36.0"
                  value={smmKg}
                  onChange={(e) => setSmmKg(e.target.value)}
                />
              </div>
            </div>
            <div className="grid-3" style={{ gap: 10 }}>
              <div className="field">
                <label className="label" htmlFor="bs-bfkg">
                  Body Fat (kg)
                </label>
                <input
                  id="bs-bfkg"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.1"
                  placeholder="17.1"
                  value={bodyFatKg}
                  onChange={(e) => setBodyFatKg(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="bs-ffm">
                  Fat-Free (kg)
                </label>
                <input
                  id="bs-ffm"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.1"
                  placeholder="63.8"
                  value={ffmKg}
                  onChange={(e) => setFfmKg(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="bs-visc">
                  Visceral Fat
                </label>
                <input
                  id="bs-visc"
                  inputMode="numeric"
                  className="input mono"
                  type="number"
                  step="1"
                  placeholder="7"
                  value={visceralFat}
                  onChange={(e) => setVisceralFat(e.target.value)}
                />
              </div>
            </div>
            <div className="grid-3" style={{ gap: 10 }}>
              <div className="field">
                <label className="label" htmlFor="bs-subq">
                  Subcut. Fat (%)
                </label>
                <input
                  id="bs-subq"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.1"
                  placeholder="18.2"
                  value={subqPct}
                  onChange={(e) => setSubqPct(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="bs-whr">
                  Waist/Hip Ratio
                </label>
                <input
                  id="bs-whr"
                  inputMode="decimal"
                  className="input mono"
                  type="number"
                  step="0.01"
                  placeholder="0.88"
                  value={whr}
                  onChange={(e) => setWhr(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="bs-bmr">
                  BMR (kcal)
                </label>
                <input
                  id="bs-bmr"
                  inputMode="numeric"
                  className="input mono"
                  type="number"
                  step="1"
                  placeholder="1745"
                  value={bmr}
                  onChange={(e) => setBmr(e.target.value)}
                />
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label className="label" htmlFor="bs-score">
                  Health Score
                </label>
                <input
                  id="bs-score"
                  inputMode="numeric"
                  className="input mono"
                  type="number"
                  step="1"
                  placeholder="79"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="bs-age">
                  Body Age
                </label>
                <input
                  id="bs-age"
                  inputMode="numeric"
                  className="input mono"
                  type="number"
                  step="1"
                  placeholder="26"
                  value={bodyAge}
                  onChange={(e) => setBodyAge(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        <div className="field">
          <label className="label" htmlFor="bs-notes">
            Notes (optional)
          </label>
          <input
            id="bs-notes"
            className="input"
            placeholder="Fasted morning weigh-in, gym machine scan…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div
          className="row"
          style={{ justifyContent: "flex-end", marginTop: 6 }}
        >
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save Entry"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
