import React, { useEffect, useRef, useState } from "react";
import { Camera, Check, Play, X } from "lucide-react";
import { MOVES } from "../lib/formMoves";
import {
  amountOf,
  canEase,
  changeOpenSets,
  changeSet,
  describeStep,
  easeWorkout,
  nextStep,
} from "../lib/guide";
import { useFormCamera, useWakeLock } from "../lib/useFormCamera";
import { FormGuide } from "./FormGuide";
import { HowToLink } from "./HowToLink";
import {
  FormLive,
  SetFields,
  SoundButton,
  SwitchCameraButton,
} from "./FormLive";
import { FormSetup } from "./FormSetup";
import { Modal } from "./Modal";
import { Segmented } from "./Segmented";

const WARN_SEC = 10;
const ALL_GOOD = "Keep doing exactly this";

const setLabel = (step) =>
  step.isWarmup ? "Warm-up set" : `Set ${step.setNumber} of ${step.setCount}`;

function Plan({ draft, isEasyDay, canEase, onEase, withCamera, onCamera }) {
  return (
    <>
      <Segmented
        label="How to count"
        options={[
          { key: "camera", label: "With camera" },
          { key: "tap", label: "Without camera" },
        ]}
        value={withCamera ? "camera" : "tap"}
        onChange={(key) => onCamera(key === "camera")}
      />
      <p>
        {withCamera
          ? "The camera counts where it can. For the other exercises you tap when a set is done. The video stays on this device and is not saved."
          : "You tap when a set is done, and the voice does the rest."}
      </p>
      {isEasyDay && (
        <div className="form-add">
          <h3>Take it easier today</h3>
          <p>
            Your sleep or your recent training says your body needs more rest.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!canEase}
            onClick={onEase}
          >
            {canEase ? "Do one set less of each" : "One set less of each"}
          </button>
        </div>
      )}
      <ol className="guide-plan">
        {draft.exercises.map((e, i) => {
          const open = e.sets.filter((s) => !s.completed);
          const move = MOVES[e.slug];
          return (
            <li key={`${e.slug}-${i}`} data-done={open.length === 0}>
              {move ? <FormGuide move={move} /> : <span />}
              <div>
                <strong>{e.name}</strong>
                <div>
                  {open.length === 0
                    ? "Done"
                    : `${open.length} ${open.length === 1 ? "set" : "sets"} of ${amountOf(e, Number(open[0].reps) || e.default_reps)}`}
                </div>
              </div>
              {withCamera && move && (
                <Camera size={20} aria-label="The camera counts" />
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function StepSetup({ step, usesCamera, notice, error, onGo, onNoCamera }) {
  const { exercise } = step;
  const move = MOVES[exercise.slug];
  const isBodyweight = exercise.tracking_mode !== "weight_reps";
  const [reps, setReps] = useState(String(step.reps));
  const [kg, setKg] = useState(
    step.weight_kg || isBodyweight ? String(step.weight_kg) : "",
  );
  return (
    <form
      className="form-intro"
      onSubmit={(e) => {
        e.preventDefault();
        onGo({ reps: Math.round(Number(reps)), weight_kg: Number(kg) || 0 });
      }}
    >
      {move && (
        <div className="form-show" data-alone={!usesCamera}>
          <FormGuide move={move} isMoving={!move.hold} />
          {usesCamera && <FormSetup move={move} />}
        </div>
      )}
      <div className="card-stack">
        <p className="form-lead">{setLabel(step)}</p>
        <HowToLink slug={exercise.slug} name={exercise.name} />
        {!usesCamera && (
          <strong className="form-total">
            {amountOf(exercise, step.reps)}
          </strong>
        )}
        {usesCamera && <p>{move.place}</p>}
        {notice && <p role="status">{notice}</p>}
        {error && (
          <>
            <p className="form-error" role="alert">
              {error}
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onNoCamera}
            >
              Go on without the camera
            </button>
          </>
        )}
        <SetFields
          exercise={exercise}
          reps={reps}
          kg={kg}
          onReps={setReps}
          onKg={setKg}
        />
        <button type="submit" className="btn btn-primary">
          {usesCamera ? <Camera size={18} /> : <Check size={18} />}
          {usesCamera ? "I am ready" : "Set done"}
        </button>
      </div>
    </form>
  );
}

function Rest({ left, total, last, set, stat, next, usesCamera, ...on }) {
  const isNew = next.exIndex !== last.exIndex;
  const move = MOVES[next.exercise.slug];
  return (
    <div className="form-done">
      <div className="guide-rest">
        <strong className="form-total" role="timer">
          {left}
        </strong>
        <p className="form-lead">seconds of rest</p>
        <div className="guide-bar">
          <div style={{ transform: `scaleX(${Math.min(1, left / total)})` }} />
        </div>
      </div>
      <div className="guide-buttons">
        <button type="button" className="btn btn-primary" onClick={on.onSkip}>
          <Play size={18} /> Go now
        </button>
        <button type="button" className="btn btn-secondary" onClick={on.onMore}>
          30 seconds more
        </button>
      </div>

      <div className="form-add">
        <h3>
          {last.exercise.name}, {setLabel(last).toLowerCase()}
        </h3>
        {stat?.tip && (
          <p>
            {stat.good} of {stat.count} good reps.{" "}
            {stat.tip === ALL_GOOD ? stat.tip : `Next set: ${stat.tip}`}.
          </p>
        )}
        <SetFields
          exercise={last.exercise}
          reps={set.reps}
          kg={set.weight_kg}
          onReps={(reps) => on.onEdit({ reps })}
          onKg={(weight_kg) => on.onEdit({ weight_kg })}
        />
        <button type="button" className="btn btn-secondary" onClick={on.onUndo}>
          Do not count it, do it again
        </button>
      </div>

      <section>
        <h3>
          Next: {isNew ? `${next.exercise.name}, ` : ""}
          {setLabel(next).toLowerCase()}
        </h3>
        <p>
          {amountOf(next.exercise, next.reps)}
          {next.weight_kg > 0 && ` with ${next.weight_kg} kg`}
          {isNew && usesCamera && `. ${move.place}`}
        </p>
        {isNew && usesCamera && (
          <div className="form-show">
            <FormGuide move={move} />
            <FormSetup move={move} />
          </div>
        )}
      </section>
    </div>
  );
}

function End({ draft, stats, isSaving, onSave, onClose }) {
  const done = draft.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.completed) }))
    .filter((e) => e.sets.length > 0);
  const setCount = done.reduce((n, e) => n + e.sets.length, 0);
  const filmed = Object.values(stats).filter((s) => s.good != null);
  const sum = (key) => filmed.reduce((n, s) => n + s[key], 0);
  if (setCount === 0)
    return (
      <div className="form-done">
        <p className="form-lead">No sets were done, so nothing is saved.</p>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Back to the workout
        </button>
      </div>
    );
  return (
    <div className="form-done">
      <strong className="form-total">
        {setCount} {setCount === 1 ? "set" : "sets"}
      </strong>
      <p className="form-lead">
        done.
        {filmed.length > 0 &&
          ` The camera saw ${sum("good")} good reps out of ${sum("count")}.`}
      </p>
      <ol className="guide-plan">
        {done.map((e, i) => (
          <li key={`${e.slug}-${i}`}>
            {MOVES[e.slug] ? <FormGuide move={MOVES[e.slug]} /> : <span />}
            <div>
              <strong>{e.name}</strong>
              <div>
                {e.sets
                  .map((s) =>
                    Number(s.weight_kg) > 0
                      ? `${amountOf(e, Number(s.reps))} with ${s.weight_kg} kg`
                      : amountOf(e, Number(s.reps)),
                  )
                  .join(", ")}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-primary"
        disabled={isSaving}
        onClick={onSave}
      >
        <Check size={18} /> {isSaving ? "Saving…" : "Save workout"}
      </button>
      <button type="button" className="btn btn-secondary" onClick={onClose}>
        Change something first
      </button>
    </div>
  );
}

/** Leads through the running workout by voice: exercise, set, rest, next. */
export function GuidedWorkout({
  draft,
  isEasyDay,
  isSaving,
  onUpdateDraft,
  onSave,
  onClose,
}) {
  const [stage, setStage] = useState("plan");
  const [withCamera, setWithCamera] = useState(true);
  const [skipped, setSkipped] = useState([]);
  const [last, setLast] = useState(null);
  const [rest, setRest] = useState({ endsAt: 0, total: 1 });
  const [left, setLeft] = useState(0);
  const [stats, setStats] = useState({});
  const [notice, setNotice] = useState(null);
  const [hasEased, setHasEased] = useState(false);
  const onRestTick = useRef(null);

  const step = nextStep(draft, skipped);
  const isFilmed = (s) => Boolean(withCamera && MOVES[s?.exercise.slug]);

  const showSetup = (next) => {
    setNotice(null);
    cam.clearError();
    if (!isFilmed(next)) cam.stop();
    setStage("setup");
    cam.say(describeStep(next));
  };

  const film = (next) => {
    setStage("live");
    cam.start({ move: MOVES[next.exercise.slug], target: next.reps });
  };

  const complete = (from, done, stat) => {
    const nextDraft = changeSet(from, step, { ...done, completed: true });
    const next = nextStep(nextDraft, skipped);
    onUpdateDraft(nextDraft);
    setLast(step);
    if (stat)
      setStats((was) => ({
        ...was,
        [`${step.exIndex}-${step.setIndex}`]: stat,
      }));
    if (!next) {
      cam.stop();
      setStage("end");
      cam.say("Workout done. Well done.", { afterLast: true });
      return;
    }
    const total = Math.max(5, Number(step.exercise.default_rest_sec) || 60);
    setRest({ endsAt: Date.now() + total * 1000, total, hasWarned: false });
    setLeft(total);
    setStage("rest");
    const tip =
      stat?.tip && stat.tip !== ALL_GOOD ? `Next set: ${stat.tip}.` : "";
    cam.say(`Rest for ${total} seconds. ${tip}`, { afterLast: true });
  };

  const cam = useFormCamera({
    keepOpen: true,
    onDone: (result) => {
      if (result.count > 0) {
        complete(draft, { reps: result.count }, result);
        return;
      }
      setNotice("Nothing was counted, so nothing was added.");
      setStage("setup");
    },
    onError: () => setStage("setup"),
  });
  useWakeLock(true);

  const goOn = () => {
    if (step.exIndex === last.exIndex && isFilmed(step)) film(step);
    else showSetup(step);
  };

  useEffect(() => {
    onRestTick.current = () => {
      const now = Math.max(0, Math.ceil((rest.endsAt - Date.now()) / 1000));
      setLeft(now);
      if (now === 0) {
        navigator.vibrate?.([180, 100, 180]);
        goOn();
      } else if (now <= WARN_SEC && !rest.hasWarned && rest.total > WARN_SEC) {
        setRest((was) => ({ ...was, hasWarned: true }));
        cam.say(`${now} seconds. Next, ${describeStep(step)}`);
      }
    };
  });

  useEffect(() => {
    if (stage !== "rest") return undefined;
    const id = setInterval(() => onRestTick.current(), 250);
    return () => clearInterval(id);
  }, [stage]);

  const skipExercise = () => {
    const nextSkipped = [...skipped, step.exIndex];
    const next = nextStep(draft, nextSkipped);
    setSkipped(nextSkipped);
    if (next) showSetup(next);
    else {
      cam.stop();
      setStage("end");
    }
  };

  const undo = () => {
    onUpdateDraft(
      changeSet(draft, last, { reps: last.reps, completed: false }),
    );
    setStats(
      ({ [`${last.exIndex}-${last.setIndex}`]: _, ...others }) => others,
    );
    showSetup(last);
  };

  const title =
    stage === "plan"
      ? draft.title
      : stage === "rest"
        ? "Rest"
        : stage === "end"
          ? "Workout done"
          : step.exercise.name;

  return (
    <Modal
      label="Guided workout"
      onClose={onClose}
      keepOnBackdrop
      className="form-panel"
    >
      <div className="form-top">
        <h2>{title}</h2>
        {stage === "live" && <SwitchCameraButton cam={cam} />}
        <SoundButton cam={cam} />
        <button
          type="button"
          className="story-button"
          aria-label="Stop the guide"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {stage === "plan" && (
        <div className="form-done">
          <Plan
            draft={draft}
            isEasyDay={isEasyDay && (hasEased || canEase(draft))}
            canEase={!hasEased}
            onEase={() => {
              setHasEased(true);
              onUpdateDraft(easeWorkout(draft));
            }}
            withCamera={withCamera}
            onCamera={setWithCamera}
          />
          <button
            type="button"
            className="btn btn-primary guide-start"
            onClick={() => showSetup(step)}
          >
            <Play size={18} /> Start
          </button>
        </div>
      )}

      {stage === "setup" && (
        <>
          <StepSetup
            key={`${step.exIndex}-${step.setIndex}-${withCamera}`}
            step={step}
            usesCamera={isFilmed(step)}
            notice={notice}
            error={cam.error}
            onNoCamera={() => {
              setWithCamera(false);
              cam.clearError();
            }}
            onGo={(plan) => {
              const planned = changeOpenSets(draft, step, plan);
              if (!isFilmed(step)) {
                complete(planned, plan);
                return;
              }
              onUpdateDraft(planned);
              film({ ...step, ...plan });
            }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={skipExercise}
          >
            Skip this exercise
          </button>
        </>
      )}

      {stage === "live" && (
        <FormLive
          cam={cam}
          move={MOVES[step.exercise.slug]}
          target={step.reps}
        />
      )}

      {stage === "rest" && (
        <Rest
          left={left}
          total={rest.total}
          last={last}
          set={draft.exercises[last.exIndex].sets[last.setIndex]}
          stat={stats[`${last.exIndex}-${last.setIndex}`]}
          next={step}
          usesCamera={isFilmed(step)}
          onSkip={goOn}
          onMore={() =>
            setRest((was) => ({
              endsAt: was.endsAt + 30000,
              total: was.total + 30,
              hasWarned: false,
            }))
          }
          onEdit={(patch) => onUpdateDraft(changeSet(draft, last, patch))}
          onUndo={undo}
        />
      )}

      {stage === "end" && (
        <End
          draft={draft}
          stats={stats}
          isSaving={isSaving}
          onSave={onSave}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
