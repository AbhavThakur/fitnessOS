import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, ArrowRight, ArrowLeft, Sparkles } from "lucide-react";
import { BASELINE_BODY_SCAN } from "../data/defaults";
import { WelcomePage } from "./WelcomePage";

export function OnboardingWizard({ user, onComplete }) {
  const defaultName =
    user?.user_metadata?.display_name ||
    (user?.email
      ? user.email
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : "");

  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(defaultName);
  const [heightCm, setHeightCm] = useState(181);
  const [birthYear, setBirthYear] = useState(2000);
  const [sex, setSex] = useState("M");

  const [gymDays, setGymDays] = useState(3);
  const [badmintonDays, setBadmintonDays] = useState(1);
  const [treksMonth, setTreksMonth] = useState(1);
  const [splitStyle, setSplitStyle] = useState("upper_lower");

  const [scanMode, setScanMode] = useState("skip"); // 'skip' | 'custom' | 'preset'
  const [weightKg, setWeightKg] = useState("");
  const [bfPct, setBfPct] = useState("");
  const [smmKg, setSmmKg] = useState("");
  const [targetBf, setTargetBf] = useState(17.5);
  const [saving, setSaving] = useState(false);

  const handleFinish = async () => {
    setSaving(true);
    try {
      let baselineScan = null;
      if (scanMode === "preset") {
        baselineScan = BASELINE_BODY_SCAN;
      } else if (scanMode === "custom" && weightKg) {
        baselineScan = {
          measured_at: new Date().toISOString(),
          scan_type: bfPct || smmKg ? "full_scan" : "weigh_in",
          weight_kg: Number(weightKg),
          body_fat_pct: bfPct ? Number(bfPct) : null,
          skeletal_muscle_kg: smmKg ? Number(smmKg) : null,
        };
      }

      await onComplete({
        displayName: displayName.trim() || "Athlete",
        heightCm,
        birthYear,
        sex,
        preferredGymDays: gymDays,
        badmintonPerWeek: badmintonDays,
        treksPerMonth: treksMonth,
        splitStyle,
        baselineScan,
        targetBfPct: baselineScan?.body_fat_pct
          ? Number(targetBf) || null
          : null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <WelcomePage>
      <div className="auth-card stack" style={{ maxWidth: 480 }}>
        <div className="row-between">
          <div className="row" style={{ gap: 10 }}>
            <div className="brand-mark">
              <Zap size={18} fill="currentColor" />
            </div>
            <div>
              <h2 style={{ fontSize: "1.2rem" }}>Set up fitnessOS</h2>
              <div className="tiny muted">
                Step {step + 1} of 3 • Built for any Zepp watch user
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: 5 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{
                  width: step === i ? 22 : 7,
                  height: 7,
                  borderRadius: 99,
                  background:
                    step >= i ? "var(--accent)" : "var(--border-strong)",
                  transition: "all 0.2s ease",
                }}
              />
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step0"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              className="stack-sm"
            >
              <h3>Tell us about you</h3>
              <p className="small muted">
                Used only to calculate protein ranges and body numbers.
              </p>
              <div className="field">
                <label className="label" htmlFor="ob-name">
                  Name
                </label>
                <input
                  id="ob-name"
                  className="input"
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="grid-3" style={{ gap: 10 }}>
                <div className="field">
                  <label className="label" htmlFor="ob-ht">
                    Height (cm)
                  </label>
                  <input
                    id="ob-ht"
                    className="input mono"
                    type="number"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="ob-by">
                    Birth Year
                  </label>
                  <input
                    id="ob-by"
                    className="input mono"
                    type="number"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="ob-sex">
                    Sex
                  </label>
                  <select
                    id="ob-sex"
                    className="select"
                    value={sex}
                    onChange={(e) => setSex(e.target.value)}
                  >
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              className="stack-sm"
            >
              <h3>Your real weekly rhythm</h3>
              <p className="small muted">
                No daily-streak guilt. Pick targets that fit your actual life —
                editable anytime.
              </p>
              <div className="grid-3" style={{ gap: 10 }}>
                <div className="field">
                  <label className="label" htmlFor="ob-gym">
                    Gym / wk
                  </label>
                  <input
                    id="ob-gym"
                    className="input mono"
                    type="number"
                    min="1"
                    max="7"
                    value={gymDays}
                    onChange={(e) => setGymDays(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="ob-bad">
                    Badminton / wk
                  </label>
                  <input
                    id="ob-bad"
                    className="input mono"
                    type="number"
                    min="0"
                    max="7"
                    value={badmintonDays}
                    onChange={(e) => setBadmintonDays(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="ob-trk">
                    Treks / mo
                  </label>
                  <input
                    id="ob-trk"
                    className="input mono"
                    type="number"
                    min="0"
                    max="10"
                    value={treksMonth}
                    onChange={(e) => setTreksMonth(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <span className="label">Starter Workout Split</span>
                <div className="stack-sm" style={{ gap: 8 }}>
                  {[
                    [
                      "upper_lower",
                      "4-Day Upper / Lower + Full Body Express",
                      "Balanced strength, court & trek recovery",
                    ],
                    [
                      "full_body",
                      "3-Day Full Body Express",
                      "Minimalist high-ROI lifting",
                    ],
                    [
                      "blank",
                      "Start Blank",
                      "Build custom splits from scratch",
                    ],
                  ].map(([key, title, desc]) => (
                    <button
                      key={key}
                      type="button"
                      className="list-item card-interactive"
                      style={{
                        textAlign: "left",
                        borderColor:
                          splitStyle === key
                            ? "var(--accent-border)"
                            : "var(--border)",
                        background:
                          splitStyle === key
                            ? "var(--accent-soft)"
                            : "rgb(var(--tint) / 0.025)",
                      }}
                      onClick={() => setSplitStyle(key)}
                    >
                      <div>
                        <div className="small" style={{ fontWeight: 700 }}>
                          {title}
                        </div>
                        <div className="tiny muted">{desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              className="stack-sm"
            >
              <h3>Optional baseline scan</h3>
              <p className="small muted">
                Start clean, enter your own latest weigh-in/scan, or load the
                Dec 24 BodyAnalyse preset.
              </p>

              <div className="segmented">
                <button
                  type="button"
                  className={scanMode === "skip" ? "active" : ""}
                  onClick={() => setScanMode("skip")}
                >
                  Skip
                </button>
                <button
                  type="button"
                  className={scanMode === "custom" ? "active" : ""}
                  onClick={() => setScanMode("custom")}
                >
                  Enter Mine
                </button>
                <button
                  type="button"
                  className={scanMode === "preset" ? "active" : ""}
                  onClick={() => setScanMode("preset")}
                >
                  Dec 24 Scan
                </button>
              </div>

              {scanMode === "custom" && (
                <div className="stack-sm">
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="field">
                      <label className="label" htmlFor="ob-w">
                        Weight (kg)
                      </label>
                      <input
                        id="ob-w"
                        inputMode="decimal"
                        className="input mono"
                        type="number"
                        step="0.1"
                        placeholder="80.0"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor="ob-bf">
                        Body Fat %
                      </label>
                      <input
                        id="ob-bf"
                        inputMode="decimal"
                        className="input mono"
                        type="number"
                        step="0.1"
                        placeholder="20.0"
                        value={bfPct}
                        onChange={(e) => setBfPct(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="field">
                      <label className="label" htmlFor="ob-smm">
                        Muscle (kg)
                      </label>
                      <input
                        id="ob-smm"
                        inputMode="decimal"
                        className="input mono"
                        type="number"
                        step="0.1"
                        placeholder="35.0"
                        value={smmKg}
                        onChange={(e) => setSmmKg(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label className="label" htmlFor="ob-tbf">
                        Target BF %
                      </label>
                      <input
                        id="ob-tbf"
                        className="input mono"
                        type="number"
                        step="0.5"
                        value={targetBf}
                        onChange={(e) => setTargetBf(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {scanMode === "preset" && (
                <div className="stat-box stack-sm" style={{ gap: 6 }}>
                  <div
                    className="row"
                    style={{ gap: 6, color: "var(--accent)" }}
                  >
                    <Sparkles size={15} />
                    <span className="small" style={{ fontWeight: 700 }}>
                      BodyAnalyse NO. 2451 (Dec 24, 2026)
                    </span>
                  </div>
                  <div className="tiny secondary mono">
                    81.8 kg • 22.5% BF • 35.9 kg SMM • Visceral 8 • BMR 1,739
                    kcal + 5 segmental zones
                  </div>
                  <div className="field" style={{ marginTop: 4 }}>
                    <label className="label" htmlFor="ob-tbf2">
                      Target Body Fat %
                    </label>
                    <input
                      id="ob-tbf2"
                      className="input mono"
                      type="number"
                      step="0.5"
                      value={targetBf}
                      onChange={(e) => setTargetBf(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="row-between" style={{ marginTop: 6 }}>
          {step > 0 ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep((s) => s - 1)}
            >
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <div />
          )}

          {step < 2 ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStep((s) => s + 1)}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={handleFinish}
            >
              {saving ? "Setting up…" : "Launch fitnessOS"}{" "}
              <Sparkles size={16} />
            </button>
          )}
        </div>
      </div>
    </WelcomePage>
  );
}
