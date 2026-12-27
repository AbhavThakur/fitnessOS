import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Zap } from "lucide-react";
import { AvatarContext, readAvatar } from "../lib/avatar";
import { Athlete } from "./Athlete";
import { WelcomePage } from "./WelcomePage";

const THIS_YEAR = new Date().getFullYear();
const LAST_STEP = 2;

const PLANS = [
  {
    key: "home",
    title: "At home",
    text: "Two short beginner workouts with dumbbells and a sturdy chair.",
    days: 2,
  },
  {
    key: "full_body",
    title: "At the gym, up to 3 days a week",
    text: "One workout for the whole body.",
    days: 3,
  },
  {
    key: "upper_lower",
    title: "At the gym, 4 days a week",
    text: "Upper body and lower body on different days.",
    days: 4,
  },
  {
    key: "blank",
    title: "I will make my own",
    text: "Start with an empty list.",
    days: 3,
  },
];

function NumberField({ id, label, value, onChange, ...rest }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </div>
  );
}

export function OnboardingWizard({ user, onComplete }) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.user_metadata?.display_name || "",
    heightCm: "",
    birthYear: "",
    sex: "",
    plan: "",
    days: "",
    walks: "0",
    badminton: "0",
    treks: "0",
    weightKg: "",
    fatPct: "",
  });
  const set = (key) => (value) => setForm((was) => ({ ...was, [key]: value }));

  const finish = async () => {
    setSaving(true);
    try {
      await onComplete({
        displayName: form.name.trim(),
        heightCm: form.heightCm,
        birthYear: form.birthYear,
        sex: form.sex,
        preferredGymDays: form.days,
        walksPerWeek: form.walks,
        badmintonPerWeek: form.badminton,
        treksPerMonth: form.treks,
        splitStyle: form.plan,
        baselineScan: form.weightKg
          ? {
              measured_at: new Date().toISOString(),
              scan_type: form.fatPct ? "full_scan" : "weigh_in",
              weight_kg: Number(form.weightKg),
              body_fat_pct: form.fatPct ? Number(form.fatPct) : null,
            }
          : null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <WelcomePage>
      <form
        className="auth-card stack"
        style={{ maxWidth: 480 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (step < LAST_STEP) setStep(step + 1);
          else finish();
        }}
      >
        <div className="row" style={{ gap: 10 }}>
          <div className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </div>
          <div>
            <h2 style={{ fontSize: "1.2rem" }}>Set up fitnessOS</h2>
            <div className="small muted">Step {step + 1} of 3</div>
          </div>
        </div>

        {step === 0 && (
          <div className="stack-sm">
            <h3>About you</h3>
            <div className="field">
              <label className="label" htmlFor="ob-name">
                Name
              </label>
              <input
                id="ob-name"
                className="input"
                autoComplete="given-name"
                required
                maxLength={60}
                value={form.name}
                onChange={(e) => set("name")(e.target.value)}
              />
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <NumberField
                id="ob-height"
                label="Height (cm)"
                value={form.heightCm}
                onChange={set("heightCm")}
                required
                min={100}
                max={230}
                step="any"
              />
              <NumberField
                id="ob-year"
                label="Birth year"
                value={form.birthYear}
                onChange={set("birthYear")}
                required
                min={THIS_YEAR - 100}
                max={THIS_YEAR - 13}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="ob-sex">
                Sex
              </label>
              <select
                id="ob-sex"
                className="select"
                required
                value={form.sex}
                onChange={(e) => set("sex")(e.target.value)}
              >
                <option value="" disabled>
                  Choose
                </option>
                <option value="F">Female</option>
                <option value="M">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            {form.sex && (
              <>
                <div className="avatar-preview">
                  <AvatarContext.Provider
                    value={readAvatar(undefined, form.sex)}
                  >
                    <Athlete place="stand" muscles={[]} />
                  </AvatarContext.Provider>
                </div>
                <p className="small muted">
                  This is you in the app. You can change the look later.
                </p>
              </>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="stack-sm">
            <fieldset className="plan-choices">
              <legend>Where do you want to train?</legend>
              {PLANS.map((plan) => (
                <label key={plan.key} className="list-item">
                  <input
                    type="radio"
                    name="plan"
                    required
                    value={plan.key}
                    checked={form.plan === plan.key}
                    onChange={() =>
                      setForm((was) => ({
                        ...was,
                        plan: plan.key,
                        days: String(plan.days),
                      }))
                    }
                  />
                  <span>
                    <strong>{plan.title}</strong>
                    <span className="small muted">{plan.text}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <h3>Your goals</h3>
            <p className="small muted">
              Put 0 for anything you do not do. You can change this later.
            </p>
            <div className="grid-2" style={{ gap: 10 }}>
              <NumberField
                id="ob-days"
                label="Workouts a week"
                value={form.days}
                onChange={set("days")}
                required
                min={1}
                max={7}
              />
              <NumberField
                id="ob-walks"
                label="Walks a week"
                value={form.walks}
                onChange={set("walks")}
                min={0}
                max={14}
              />
              <NumberField
                id="ob-badminton"
                label="Badminton a week"
                value={form.badminton}
                onChange={set("badminton")}
                min={0}
                max={7}
              />
              <NumberField
                id="ob-treks"
                label="Treks a month"
                value={form.treks}
                onChange={set("treks")}
                min={0}
                max={10}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack-sm">
            <h3>Your weight, if you know it</h3>
            <p className="small muted">
              You can leave both empty and add them later.
            </p>
            <div className="grid-2" style={{ gap: 10 }}>
              <NumberField
                id="ob-weight"
                label="Weight (kg)"
                value={form.weightKg}
                onChange={set("weightKg")}
                required={Boolean(form.fatPct)}
                min={21}
                max={349}
                step="any"
              />
              <NumberField
                id="ob-fat"
                label="Body fat (%)"
                value={form.fatPct}
                onChange={set("fatPct")}
                min={2}
                max={70}
                step="any"
              />
            </div>
            {form.plan === "home" && (
              <p>
                Start with light dumbbells, use a chair that cannot slide, and
                stop if something hurts.
              </p>
            )}
          </div>
        )}

        <div className="row-between">
          {step > 0 ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {step < LAST_STEP ? (
              <>
                Continue <ArrowRight size={16} />
              </>
            ) : (
              <>
                <Check size={16} /> {saving ? "Setting up…" : "Finish setup"}
              </>
            )}
          </button>
        </div>
      </form>
    </WelcomePage>
  );
}
