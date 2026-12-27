import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { useFigure } from "../lib/avatar";
import { ExercisePlayer } from "../lib/demo3d";
import catalog from "../lib/demo3d/catalog.json";
import { Modal } from "./Modal";

/** The exercise in 3D, played by the MIT-licensed TalktoFit player. */
export function DemoSheet({ name, id, onClose }) {
  const sex = useFigure().isWoman ? "female" : "male";
  const exercise = catalog.find((e) => e.id === id);
  const canvasRef = useRef(null);
  const playerRef = useRef(null);
  const [status, setStatus] = useState("loading");
  const [mistake, setMistake] = useState(null);
  const [muscle, setMuscle] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    let isOpen = true;
    let player;
    const start = async () => {
      player = new ExercisePlayer(canvasRef.current, {
        data: "/demo3d",
        accent: 0xff7d3b,
      });
      playerRef.current = player;
      await player.load(
        id,
        sex,
        exercise.muscles.map((m) => m.share),
      );
    };
    start()
      .then(() => isOpen && setStatus("ready"))
      .catch(() => isOpen && setStatus("failed"));
    return () => {
      isOpen = false;
      player?.dispose();
    };
  }, [id, sex, exercise]);

  const show = (next) => {
    playerRef.current.compare(next);
    setMistake(next);
  };
  const pick = (index) => {
    const next = index === muscle ? 0 : index;
    show(null);
    playerRef.current.select(next);
    setMuscle(next);
  };
  const togglePlay = () => {
    if (isPlaying) playerRef.current.pause();
    else playerRef.current.play();
    setIsPlaying(!isPlaying);
  };
  const toggleSlow = () => {
    playerRef.current.speed = isSlow ? 1 : 0.4;
    setIsSlow(!isSlow);
  };
  const isReady = status === "ready";

  return (
    <Modal label={`How to do ${name}`} onClose={onClose}>
      <div className="row-between">
        <h2>{name}</h2>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <div className="demo-stage">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`A figure doing the ${name}. Drag to turn it.`}
        />
        {!isReady && (
          <p role="status">
            {status === "loading"
              ? "Loading the 3D view…"
              : "The 3D view could not be shown. Check your connection and try again."}
          </p>
        )}
      </div>

      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!isReady}
          onClick={togglePlay}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          className={`chip ${isSlow ? "active" : ""}`}
          aria-pressed={isSlow}
          disabled={!isReady}
          onClick={toggleSlow}
        >
          Slow motion
        </button>
      </div>

      <div className="row-wrap" role="group" aria-label="Form">
        {[null, ...exercise.mistakes].map((m) => (
          <button
            key={m?.id || "good"}
            type="button"
            className={`chip ${mistake?.id === m?.id ? "active" : ""}`}
            aria-pressed={mistake?.id === m?.id}
            disabled={!isReady}
            onClick={() => show(m)}
          >
            {m ? m.label : "Right way"}
          </button>
        ))}
      </div>

      <div className="row-wrap" role="group" aria-label="Muscles at work">
        <span className="small muted">Muscles at work</span>
        {exercise.muscles.map((m, i) => (
          <button
            key={m.name}
            type="button"
            className={`chip ${muscle === i + 1 ? "active" : ""}`}
            aria-pressed={muscle === i + 1}
            disabled={!isReady}
            onClick={() => pick(i + 1)}
          >
            {m.name}
          </button>
        ))}
      </div>

      <p className="tiny muted">
        3D figures by TalktoFit (MIT licence). This is not medical advice.
      </p>
    </Modal>
  );
}
