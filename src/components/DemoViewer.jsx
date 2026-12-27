import React, { useEffect, useRef, useState } from "react";
import { Check, Pause, Play, X } from "lucide-react";
import { useFigure } from "../lib/avatar";
import { ExercisePlayer } from "../lib/demo3d";
import catalog from "../lib/demo3d/catalog.json";
import { FORM_TIPS } from "../lib/formTips";

const SPEEDS = [
  { value: 1, label: "Normal" },
  { value: 0.5, label: "Half speed" },
  { value: 0.25, label: "Very slow" },
];
const NOTHING = { mistake: null, isWrong: false, muscle: 0 };

/** One exercise in 3D: right and wrong form, played by the MIT TalktoFit player. */
export function DemoViewer({ name, id }) {
  const ownSex = useFigure().isWoman ? "female" : "male";
  const [sex, setSex] = useState(ownSex);
  const exercise = catalog.find((e) => e.id === id);
  const key = `${id}-${sex}`;
  const canvasRef = useRef(null);
  const scrubRef = useRef(null);
  const playerRef = useRef(null);
  const [result, setResult] = useState({ key: "", isOk: false });
  const [picked, setPicked] = useState({ key: "", ...NOTHING });
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);

  const isReady = result.key === key && result.isOk;
  const hasFailed = result.key === key && !result.isOk;
  // A new exercise or body starts with nothing picked
  const { mistake, isWrong, muscle } = picked.key === key ? picked : NOTHING;

  useEffect(
    () => () => {
      playerRef.current?.dispose();
      playerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      playerRef.current ||= new ExercisePlayer(canvasRef.current, {
        data: "/demo3d",
        accent: 0xff7d3b,
        onFrame: (frame) => {
          if (scrubRef.current) scrubRef.current.value = frame;
        },
      });
      const player = playerRef.current;
      const { muscles } = catalog.find((e) => e.id === id);
      await player.load(
        id,
        sex,
        muscles.map((m) => m.share),
      );
      if (!isCurrent) return;
      scrubRef.current.max = player.frames - 1;
      setResult({ key: `${id}-${sex}`, isOk: true });
    };
    load().catch(() => {
      if (isCurrent) setResult({ key: `${id}-${sex}`, isOk: false });
    });
    return () => {
      isCurrent = false;
    };
  }, [id, sex]);

  const show = (next, wrong = true) => {
    playerRef.current.compare(next, wrong);
    setPicked({
      key,
      mistake: next,
      isWrong: Boolean(next) && wrong,
      muscle: 0,
    });
  };
  const pickMuscle = (index) => {
    const next = index === muscle ? 0 : index;
    playerRef.current.compare(null);
    playerRef.current.select(next);
    setPicked({ key, ...NOTHING, muscle: next });
  };
  const togglePlay = () => {
    if (isPlaying) playerRef.current.pause();
    else playerRef.current.play();
    setIsPlaying(!isPlaying);
  };
  const changeSpeed = (value) => {
    playerRef.current.speed = value;
    setSpeed(value);
  };
  const scrub = (frame) => {
    playerRef.current.pause();
    playerRef.current.seek(frame);
    setIsPlaying(false);
  };
  const tone = !mistake ? "" : isWrong ? "wrong" : "right";

  return (
    <div className="demo-viewer">
      <div className="demo-stage" data-tone={tone}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`A figure doing the ${name}. Drag to turn it.`}
        />
        <div className="demo-body" role="group" aria-label="Figure">
          {[
            ["female", "Woman"],
            ["male", "Man"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sex === value}
              onClick={() => setSex(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {!isReady && (
          <p className="demo-note" role="status">
            {hasFailed
              ? "The 3D view could not be shown. Check your connection and try again."
              : "Loading the 3D view…"}
          </p>
        )}
      </div>
      {isReady && mistake && (
        <p className={`demo-verdict ${tone}`} role="status">
          {isWrong ? <X size={18} /> : <Check size={18} />}
          <span>
            {isWrong ? `Wrong: ${mistake.label}` : FORM_TIPS[mistake.label]}
          </span>
        </p>
      )}

      <div className="demo-controls">
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          aria-label={isPlaying ? "Pause" : "Play"}
          disabled={!isReady}
          onClick={togglePlay}
        >
          {isPlaying ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <input
          ref={scrubRef}
          type="range"
          min="0"
          max="1"
          defaultValue="0"
          aria-label="Move through the exercise"
          disabled={!isReady}
          onChange={(e) => scrub(Number(e.target.value))}
        />
        <select
          className="select"
          aria-label="Speed"
          value={speed}
          disabled={!isReady}
          onChange={(e) => changeSpeed(Number(e.target.value))}
        >
          {SPEEDS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="demo-form" role="group" aria-label="Form">
        <button
          type="button"
          className="right"
          aria-pressed={!isWrong}
          disabled={!isReady}
          onClick={() => (isWrong ? show(mistake, false) : show(null))}
        >
          <Check size={17} /> Correct form
        </button>
        <button
          type="button"
          className="wrong"
          aria-pressed={isWrong}
          disabled={!isReady}
          onClick={() => show(mistake || exercise.mistakes[0])}
        >
          <X size={17} /> Wrong form
        </button>
      </div>

      <h3>Common mistakes and how to fix them</h3>
      <ul className="demo-mistakes">
        {exercise.mistakes.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              aria-pressed={mistake?.id === m.id}
              disabled={!isReady}
              onClick={() => show(m, !(mistake?.id === m.id && isWrong))}
            >
              <strong>
                <X size={15} /> {m.label}
              </strong>
              <span>
                <Check size={15} /> {FORM_TIPS[m.label]}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="row-wrap" role="group" aria-label="Muscles at work">
        <span className="small muted">Muscles at work</span>
        {exercise.muscles.map((m, i) => (
          <button
            key={m.name}
            type="button"
            className={`chip ${muscle === i + 1 ? "active" : ""}`}
            aria-pressed={muscle === i + 1}
            disabled={!isReady}
            onClick={() => pickMuscle(i + 1)}
          >
            {m.name}
          </button>
        ))}
      </div>

      <p className="tiny muted">
        3D figures by TalktoFit (MIT licence). This is not medical advice.
      </p>
    </div>
  );
}
