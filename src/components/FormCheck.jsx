import React, { useState } from "react";
import { Camera, Check, ChevronLeft, Film, Minus, Plus, X } from "lucide-react";
import { EXERCISE_CATEGORIES } from "../data/defaults";
import { MOVES } from "../lib/formMoves";
import { useFormCamera, useWakeLock } from "../lib/useFormCamera";
import { FormGuide } from "./FormGuide";
import {
  FormLive,
  SetFields,
  SoundButton,
  SwitchCameraButton,
} from "./FormLive";
import { FormSetup } from "./FormSetup";
import { Modal } from "./Modal";

function Picker({ exercises, onPick }) {
  const groups = EXERCISE_CATEGORIES.map((category) => ({
    category,
    items: exercises.filter((e) => e.category === category),
  })).filter((g) => g.items.length > 0);
  return (
    <div className="form-picker">
      <p className="form-lead">
        Which exercise are you doing? The camera needs to know what to look for.
      </p>
      {groups.map(({ category, items }) => (
        <section key={category}>
          <h3>{category}</h3>
          <div className="form-choices">
            {items.map((e) => (
              <button key={e.slug} type="button" onClick={() => onPick(e.slug)}>
                <FormGuide move={MOVES[e.slug]} />
                <span>{e.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Target({ isHold, value, onChange }) {
  const step = isHold ? 5 : 1;
  const unit = isHold ? "seconds" : "reps";
  return (
    <div className="form-target">
      <span>Stop me at</span>
      <button
        type="button"
        className="story-button"
        aria-label={`Fewer ${unit}`}
        disabled={value <= step}
        onClick={() => onChange(value - step)}
      >
        <Minus size={20} />
      </button>
      <strong aria-live="polite">
        {value} {unit}
      </strong>
      <button
        type="button"
        className="story-button"
        aria-label={`More ${unit}`}
        disabled={value >= 300}
        onClick={() => onChange(value + step)}
      >
        <Plus size={20} />
      </button>
    </div>
  );
}

function AddSet({ exercise, result, weight, hasWorkout, onAdd }) {
  const isBodyweight = exercise.tracking_mode !== "weight_reps";
  const [reps, setReps] = useState(String(result.count));
  const [kg, setKg] = useState(weight || isBodyweight ? String(weight) : "");
  return (
    <form
      className="form-add"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd({
          reps: Math.round(Number(reps)),
          weight_kg: Number(kg) || 0,
          startedAt: result.startedAt,
        });
      }}
    >
      <h3>Add this set to today&apos;s workout?</h3>
      <SetFields
        exercise={exercise}
        reps={reps}
        kg={kg}
        onReps={setReps}
        onKg={setKg}
      />
      <button type="submit" className="btn btn-primary">
        <Check size={18} /> Add to today&apos;s workout
      </button>
      <p className="small">
        {hasWorkout
          ? "It goes into the workout you have running."
          : "This starts today's workout with the set in it."}{" "}
        Nothing is saved until you tap Finish there.
      </p>
    </form>
  );
}

export function FormCheck({
  exercises,
  initialSlug,
  weightFor,
  targetFor,
  hasWorkout,
  onAdd,
  onClose,
}) {
  const [slug, setSlug] = useState(initialSlug || null);
  const [stage, setStage] = useState(initialSlug ? "intro" : "pick");
  const [result, setResult] = useState(null);
  const [target, setTarget] = useState(() =>
    initialSlug ? targetFor(initialSlug) : 0,
  );
  const cam = useFormCamera({
    onDone: (next) => {
      setResult(next);
      setStage("done");
    },
    onError: () => setStage("intro"),
  });
  useWakeLock(stage === "live");

  const available = exercises.filter((e) => MOVES[e.slug]);
  const exercise = available.find((e) => e.slug === slug);
  const move = MOVES[slug];

  const start = (file) => {
    setStage("live");
    cam.start({ move, target, file });
  };

  return (
    <Modal
      label="Form check"
      onClose={onClose}
      keepOnBackdrop
      className="form-panel"
    >
      <div className="form-top">
        {(stage === "intro" || stage === "done") && (
          <button
            type="button"
            className="story-button"
            aria-label="Choose another exercise"
            onClick={() => setStage("pick")}
          >
            <ChevronLeft size={20} />
          </button>
        )}
        <h2>{stage === "pick" ? "Check your form" : exercise?.name}</h2>
        {stage === "live" && (
          <>
            <SwitchCameraButton cam={cam} />
            <SoundButton cam={cam} />
          </>
        )}
        <button
          type="button"
          className="story-button"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {stage === "pick" && (
        <Picker
          exercises={available}
          onPick={(next) => {
            setSlug(next);
            setTarget(targetFor(next));
            cam.clearError();
            setStage("intro");
          }}
        />
      )}

      {stage === "intro" && (
        <div className="form-intro">
          <div className="form-show">
            <FormGuide key={slug} move={move} isMoving={!move.hold} />
            <FormSetup move={move} />
          </div>
          <div className="card-stack">
            <p className="form-lead">{move.place}</p>
            <p>
              {move.hold
                ? "You will hear the time every ten seconds, and a tip if your hips move."
                : "You will hear each rep counted, with a tip if one is off."}{" "}
              The video stays on this device and is not saved.
            </p>
            {cam.error && (
              <p className="form-error" role="alert">
                {cam.error}
              </p>
            )}
            <Target
              isHold={Boolean(move.hold)}
              value={target}
              onChange={setTarget}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => start()}
            >
              <Camera size={18} /> Start the camera
            </button>
            <label className="btn btn-secondary">
              <Film size={18} /> Check a video instead
              <input
                type="file"
                accept="video/*"
                className="form-file"
                onChange={(e) => {
                  const [file] = e.target.files;
                  if (file) start(file);
                }}
              />
            </label>
            {move.note && <p className="small">{move.note}</p>}
          </div>
        </div>
      )}

      {stage === "live" && <FormLive cam={cam} move={move} target={target} />}

      {stage === "done" && (
        <div className="form-done">
          {result.count === 0 ? (
            <p className="form-lead">
              {move.hold
                ? "No hold was timed."
                : "No full reps were counted, so there is nothing to add."}{" "}
              {move.place}
            </p>
          ) : move.hold ? (
            <>
              <strong className="form-total">{result.count}s</strong>
              <p className="form-lead">
                {result.straight >= result.count - 2
                  ? "held in a straight line all the way."
                  : `held, with ${result.straight}s in a straight line.`}
              </p>
            </>
          ) : (
            <>
              <strong className="form-total">
                {result.good} of {result.count}
              </strong>
              <p className="form-lead">
                good reps. Next set: {result.tip.toLowerCase()}.
              </p>
            </>
          )}
          {result.count > 0 && (
            <AddSet
              exercise={exercise}
              result={result}
              weight={weightFor(slug)}
              hasWorkout={hasWorkout}
              onAdd={(set) => onAdd(exercise, set)}
            />
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setStage("intro")}
          >
            {result.count > 0 ? "Do not add, try again" : "Try again"}
          </button>
          {result.reps?.length > 0 && (
            <ol className="form-reps">
              {result.reps.map((rep, i) => (
                <li key={i} data-good={rep.note === "Good rep"}>
                  <strong>{i + 1}</strong>
                  <span>{rep.note}</span>
                  {!move.untimed && (
                    <span>
                      {rep.liftSec.toFixed(1)}s lifting,{" "}
                      {rep.lowerSec.toFixed(1)}s lowering
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
          <p className="small">
            Your device checked {result.speed} pictures a second.
          </p>
        </div>
      )}
    </Modal>
  );
}
