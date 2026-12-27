import React from "react";
import { SwitchCamera, Volume2, VolumeX } from "lucide-react";
import { FormGuide } from "./FormGuide";

export function SoundButton({ cam }) {
  return (
    <button
      type="button"
      className="story-button"
      aria-label={cam.hasSound ? "Turn the voice off" : "Turn the voice on"}
      onClick={cam.toggleSound}
    >
      {cam.hasSound ? <Volume2 size={20} /> : <VolumeX size={20} />}
    </button>
  );
}

export function SwitchCameraButton({ cam }) {
  if (cam.isFile) return null;
  return (
    <button
      type="button"
      className="story-button"
      aria-label={`Use the ${cam.facing === "user" ? "back" : "front"} camera`}
      onClick={cam.switchCamera}
    >
      <SwitchCamera size={20} />
    </button>
  );
}

/** The camera picture with the count, the standing check and the last message. */
export function FormLive({ cam, move, target }) {
  const { count, stance, lastRep, isFile } = cam;
  return (
    <>
      <div className="form-view" data-mirror={!isFile && cam.facing === "user"}>
        <video ref={cam.videoRef} playsInline muted />
        <canvas ref={cam.canvasRef} />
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
        {cam.message}
      </p>
      <button type="button" className="btn btn-primary" onClick={cam.finish}>
        Finish set
      </button>
    </>
  );
}

/** Reps (or seconds) and weight of one set. */
export function SetFields({ exercise, reps, kg, onReps, onKg }) {
  const isBodyweight = exercise.tracking_mode !== "weight_reps";
  return (
    <div className="form-add-fields">
      <label>
        {exercise.tracking_mode === "duration" ? "Seconds" : "Reps"}
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min="1"
          max="999"
          required
          value={reps}
          onChange={(e) => onReps(e.target.value)}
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
          onChange={(e) => onKg(e.target.value)}
        />
      </label>
    </div>
  );
}
