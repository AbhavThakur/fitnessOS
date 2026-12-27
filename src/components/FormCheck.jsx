import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  Film,
  Minus,
  Plus,
  SwitchCamera,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { EXERCISE_CATEGORIES } from "../data/defaults";
import {
  createHoldTimer,
  createRepCounter,
  isTurnedRight,
  summariseSet,
} from "../lib/form";
import { MOVES } from "../lib/formMoves";
import { getPoseDetector } from "../lib/pose";
import { FormGuide } from "./FormGuide";
import { FormSetup } from "./FormSetup";
import { Modal } from "./Modal";

const BONES = [
  [11, 12],
  [23, 24],
  [11, 23],
  [12, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [23, 25],
  [25, 27],
  [27, 31],
  [24, 26],
  [26, 28],
  [28, 32],
];
const HIDDEN_MS = 900;
const LOST_START_MS = 2500;
const WRONG_TURN_MS = 1000;
const SAY_EVERY_SEC = 10;
const TURN = {
  side: "Turn your side to the phone",
  front: "Turn to face the phone",
  back: "Turn your back to the phone",
};
const CAN_SEE = "I can see you. Start when you are ready";

function drawBody(canvas, video, landmarks) {
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!landmarks) return;
  const unit = Math.min(canvas.width, canvas.height) / 100;
  const at = (i) => [
    landmarks[i].x * canvas.width,
    landmarks[i].y * canvas.height,
  ];
  ctx.lineCap = "round";
  ctx.lineWidth = unit * 1.6;
  ctx.strokeStyle = "#ffc93c";
  for (const [a, b] of BONES) {
    if (Math.min(landmarks[a].visibility, landmarks[b].visibility) < 0.4)
      continue;
    ctx.beginPath();
    ctx.moveTo(...at(a));
    ctx.lineTo(...at(b));
    ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  for (const i of new Set(BONES.flat())) {
    if (landmarks[i].visibility < 0.4) continue;
    ctx.beginPath();
    ctx.arc(...at(i), unit * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function say(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function openCamera(facing) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error("The camera only works on a secure (https) address.");
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: facing,
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });
}

function explain(err) {
  if (err.name === "NotAllowedError")
    return "The camera is blocked. Allow it for this site in your browser settings, then try again.";
  if (err.name === "NotFoundError")
    return "No camera was found on this device.";
  if (err.name === "NotSupportedError")
    return "This video cannot be played here.";
  return `The camera check could not start. ${err.message}`;
}

const stepBack = ({ needs }) =>
  !needs.includes("ankle")
    ? "Step back until your head, hands and hips are in the picture"
    : needs.includes("shoulder")
      ? "Step back until your whole body is in the picture"
      : "Move the phone until your hips and feet are in the picture";

/** Runs `onFrame(timeMs)` once for every new picture of the video. */
function eachFrame(video, onFrame) {
  if (video.requestVideoFrameCallback) {
    let id;
    const tick = (_, { mediaTime }) => {
      id = video.requestVideoFrameCallback(tick);
      onFrame(mediaTime * 1000);
    };
    id = video.requestVideoFrameCallback(tick);
    return () => video.cancelVideoFrameCallback(id);
  }
  let id;
  let last = -1;
  const tick = () => {
    id = requestAnimationFrame(tick);
    if (video.readyState < 2 || video.currentTime === last) return;
    last = video.currentTime;
    onFrame(last * 1000);
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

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
  const isHold = Boolean(MOVES[exercise.slug].hold);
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
      <div className="form-add-fields">
        <label>
          {isHold ? "Seconds" : "Reps"}
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min="1"
            max="999"
            required
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
        </label>
        <label>
          {isBodyweight ? "Added weight (kg)" : "Weight (kg)"}
          <input
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            max="999"
            step="any"
            required={!isBodyweight}
            value={kg}
            onChange={(e) => setKg(e.target.value)}
          />
        </label>
      </div>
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
  const [error, setError] = useState(null);
  const [facing, setFacing] = useState("user");
  const [isFile, setIsFile] = useState(false);
  const [hasSound, setHasSound] = useState(true);
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [target, setTarget] = useState(() =>
    initialSlug ? targetFor(initialSlug) : 0,
  );
  const [stance, setStance] = useState({ isSeen: false, isTurned: false });
  const [lastRep, setLastRep] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const runRef = useRef(null);
  const soundRef = useRef(true);

  const available = exercises.filter((e) => MOVES[e.slug]);
  const exercise = available.find((e) => e.slug === slug);
  const move = MOVES[slug];

  const stop = () => {
    const run = runRef.current;
    runRef.current = null;
    if (!run) return;
    run.stopFrames?.();
    run.stream?.getTracks().forEach((track) => track.stop());
    if (run.url) URL.revokeObjectURL(run.url);
    run.lock?.release().catch(() => {});
  };

  useEffect(
    () => () => {
      stop();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const finish = () => {
    const run = runRef.current;
    if (!run) return;
    stop();
    const elapsed = run.startedAt ? performance.now() - run.startedAt : 0;
    const base = {
      startedAt: Date.now() - elapsed,
      speed: Math.round(run.frames / Math.max(1, elapsed / 1000)),
    };
    if (move.hold) {
      const { seconds, straight } = run.counter.seconds();
      setResult({ ...base, count: seconds, straight });
    } else {
      const { reps } = run.counter;
      setResult({ ...base, count: 0, ...summariseSet(reps), reps: [...reps] });
    }
    setStage("done");
  };

  /** Shows a message once, and says it. */
  const createSpeaker = () => {
    let shown = null;
    return (text, spoken = text) => {
      if (!text || text === shown) return;
      shown = text;
      setMessage(text);
      if (soundRef.current) say(spoken);
    };
  };

  const createRepHandler = (goal) => {
    const tell = createSpeaker();
    let lastSeen = null;
    let waitingSince = null;
    let turnedAt = null;
    return (state, time, isTurned) => {
      turnedAt = isTurned ? time : (turnedAt ?? time);
      if (state.status !== "hidden") lastSeen = time;
      lastSeen ??= time;
      if (state.status !== "ready") waitingSince = null;
      else waitingSince ??= time;

      if (state.status === "counted") {
        const total = state.reps.length;
        const { note, lowerSec } = state.reps.at(-1);
        const isGood = note === "Good rep";
        const left = goal - total;
        const cheer =
          left === 0
            ? "Set done"
            : left === 1
              ? "Last one"
              : left === 2
                ? "Two more"
                : null;
        setCount(total);
        setLastRep({
          good: state.reps.filter((r) => r.note === "Good rep").length,
          lowerSec,
        });
        setMessage(isGood && cheer ? cheer : note);
        if (soundRef.current)
          say([total, !isGood && note, cheer].filter(Boolean).join(". "));
        tell(null);
        if (left === 0) finish();
      } else if (state.status === "short") tell(move.further);
      else if (state.status === "hidden") {
        if (time - lastSeen > HIDDEN_MS) tell(stepBack(move));
      } else if (state.reps.length > 0) return;
      else if (time - turnedAt > WRONG_TURN_MS) tell(TURN[move.view]);
      else if (!isTurned) return;
      else if (state.status === "resting") tell(CAN_SEE);
      else if (waitingSince != null && time - waitingSince > LOST_START_MS)
        tell(move.begin);
    };
  };

  const createHoldHandler = (goal) => {
    const tell = createSpeaker();
    let lastSeen = null;
    let said = 0;
    return (state, time) => {
      if (state.status !== "hidden") lastSeen = time;
      lastSeen ??= time;
      setCount(state.seconds);
      if (goal && state.seconds >= goal) {
        tell("Set done", `${goal} seconds. Set done`);
        finish();
      } else if (state.status === "hidden") {
        if (time - lastSeen > HIDDEN_MS) tell(stepBack(move));
      } else if (state.status === "ready") tell(move.begin);
      else if (state.tip) tell(state.tip);
      else {
        const mark = Math.floor(state.seconds / SAY_EVERY_SEC) * SAY_EVERY_SEC;
        if (mark > said) {
          said = mark;
          tell(`${mark} seconds`);
        } else if (state.seconds < SAY_EVERY_SEC) tell("Hold it there");
      }
    };
  };

  const start = async ({ file = null, camera = facing } = {}) => {
    stop();
    const run = {
      counter: move.hold ? createHoldTimer(move) : createRepCounter(move),
      frames: 0,
    };
    runRef.current = run;
    const isStale = () => runRef.current !== run;
    setError(null);
    setCount(0);
    setLastRep(null);
    setStance({ isSeen: false, isTurned: false });
    setMessage("Getting ready…");
    setIsFile(Boolean(file));
    setFacing(camera);
    setStage("live");
    // iPhones only allow speech later if it was first used during a tap
    if (soundRef.current) say(" ");

    try {
      if (!file) {
        const stream = await openCamera(camera);
        if (isStale())
          return stream.getTracks().forEach((track) => track.stop());
        run.stream = stream;
      }
      const detector = await getPoseDetector();
      // The video element appears with the live stage, one paint after the tap
      await new Promise(requestAnimationFrame);
      if (isStale()) return undefined;

      const video = videoRef.current;
      if (file) {
        run.url = URL.createObjectURL(file);
        video.srcObject = null;
        video.src = run.url;
        video.onended = finish;
      } else {
        video.removeAttribute("src");
        video.onended = null;
        video.srcObject = run.stream;
      }
      await video.play();
      if (isStale()) return undefined;
      if (file) {
        // The first look takes seconds, and a playing video would lose a rep to it
        video.pause();
        detector.detectForVideo(video, performance.now());
        video.currentTime = 0;
        await video.play();
        if (isStale()) return undefined;
      }
      navigator.wakeLock
        ?.request("screen")
        .then((lock) => (isStale() ? lock.release() : (run.lock = lock)))
        .catch(() => {});

      run.startedAt = performance.now();
      // A recorded video is always checked to its end
      const goal = file ? null : target;
      const handle = move.hold
        ? createHoldHandler(goal)
        : createRepHandler(goal);
      run.stopFrames = eachFrame(video, (mediaTime) => {
        if (isStale()) return;
        const now = performance.now();
        const landmarks =
          detector.detectForVideo(video, now).landmarks[0] || null;
        run.frames += 1;
        // A recorded video keeps its own clock, so a slow device still times it right
        const time = file ? mediaTime : now;
        const aspect = video.videoWidth / video.videoHeight;
        const state = run.counter.push(landmarks, time, aspect);
        const isSeen = state.status !== "hidden";
        const isTurned = isSeen && isTurnedRight(move, landmarks, aspect);
        setStance((was) =>
          was.isSeen === isSeen && was.isTurned === isTurned
            ? was
            : { isSeen, isTurned },
        );
        drawBody(canvasRef.current, video, landmarks);
        handle(state, time, isTurned);
      });
    } catch (err) {
      if (isStale()) return undefined;
      stop();
      setError(explain(err));
      setStage("intro");
    }
    return undefined;
  };

  const toggleSound = () => {
    soundRef.current = !hasSound;
    setHasSound(!hasSound);
    if (hasSound) window.speechSynthesis?.cancel();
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
            {!isFile && (
              <button
                type="button"
                className="story-button"
                aria-label={`Use the ${facing === "user" ? "back" : "front"} camera`}
                onClick={() =>
                  start({ camera: facing === "user" ? "environment" : "user" })
                }
              >
                <SwitchCamera size={20} />
              </button>
            )}
            <button
              type="button"
              className="story-button"
              aria-label={hasSound ? "Turn the voice off" : "Turn the voice on"}
              onClick={toggleSound}
            >
              {hasSound ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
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
            setError(null);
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
            {error && (
              <p className="form-error" role="alert">
                {error}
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
                  if (file) start({ file });
                }}
              />
            </label>
            {move.note && <p className="small">{move.note}</p>}
          </div>
        </div>
      )}

      {stage === "live" && (
        <>
          <div className="form-view" data-mirror={!isFile && facing === "user"}>
            <video ref={videoRef} playsInline muted />
            <canvas ref={canvasRef} />
            <strong className="form-count" aria-hidden="true">
              {count}
              {!isFile && <small>of {target}</small>}
            </strong>
          </div>
          <div className="form-strip">
            {count === 0 && (
              <div className="form-stance">
                <FormGuide move={move} still={0} />
                <ul>
                  <li data-ok={stance.isSeen}>In the picture</li>
                  <li data-ok={stance.isTurned}>Turned the right way</li>
                </ul>
              </div>
            )}
            {lastRep && (
              <dl className="form-stats">
                <div>
                  <dt>Good reps</dt>
                  <dd>
                    {lastRep.good} of {count}
                  </dd>
                </div>
                {!move.untimed && (
                  <div>
                    <dt>Last lowering</dt>
                    <dd>{lastRep.lowerSec.toFixed(1)}s</dd>
                  </div>
                )}
              </dl>
            )}
          </div>
          <p className="form-message" role="status">
            {message}
          </p>
          <button type="button" className="btn btn-primary" onClick={finish}>
            Finish set
          </button>
        </>
      )}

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
