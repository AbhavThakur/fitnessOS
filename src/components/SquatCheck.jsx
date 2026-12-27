import React, { useEffect, useRef, useState } from "react";
import { Camera, Film, SwitchCamera, Volume2, VolumeX, X } from "lucide-react";
import { createPoseDetector } from "../lib/pose";
import { createSquatCounter, summariseSet } from "../lib/squat";
import { Modal } from "./Modal";
import { SquatGuide } from "./SquatGuide";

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
const STEP_BACK = "Step back until your whole body is in the picture";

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

/** The message only changes when there is something new to do or hear. */
function nextMessage(state, hiddenFor) {
  if (state.status === "counted") return state.reps.at(-1).note;
  if (state.status === "shallow") return "Go lower for it to count";
  if (state.status === "hidden")
    return hiddenFor > HIDDEN_MS ? STEP_BACK : null;
  if (state.status === "standing" && state.reps.length === 0)
    return "I can see you. Start when you are ready";
  return null;
}

export function SquatCheck({ onClose }) {
  const [stage, setStage] = useState("intro");
  const [error, setError] = useState(null);
  const [facing, setFacing] = useState("user");
  const [isFile, setIsFile] = useState(false);
  const [hasSound, setHasSound] = useState(true);
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const runRef = useRef(null);
  const detectorRef = useRef(null);
  const soundRef = useRef(true);

  const stop = () => {
    const run = runRef.current;
    runRef.current = null;
    if (!run) return;
    cancelAnimationFrame(run.frame);
    run.stream?.getTracks().forEach((track) => track.stop());
    if (run.url) URL.revokeObjectURL(run.url);
    run.lock?.release().catch(() => {});
  };

  useEffect(
    () => () => {
      stop();
      window.speechSynthesis?.cancel();
      detectorRef.current?.then((d) => d.close()).catch(() => {});
      detectorRef.current = null;
    },
    [],
  );

  const finish = () => {
    const run = runRef.current;
    if (!run) return;
    stop();
    const { reps } = run.counter;
    const seconds = (performance.now() - run.startedAt) / 1000;
    setResult({
      ...summariseSet(reps),
      reps: [...reps],
      speed: Math.round(run.frames / Math.max(1, seconds)),
    });
    setStage("done");
  };

  const start = async ({ file = null, camera = facing } = {}) => {
    stop();
    const run = { counter: createSquatCounter(), frames: 0 };
    runRef.current = run;
    const isStale = () => runRef.current !== run;
    setError(null);
    setCount(0);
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
      detectorRef.current ||= createPoseDetector().catch((err) => {
        detectorRef.current = null;
        throw err;
      });
      const detector = await detectorRef.current;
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
      let lastFrame = -1;
      let lastSeen = null;
      let shown = null;
      const tick = () => {
        if (isStale()) return;
        run.frame = requestAnimationFrame(tick);
        if (video.readyState < 2 || video.currentTime === lastFrame) return;
        lastFrame = video.currentTime;
        const now = performance.now();
        const landmarks =
          detector.detectForVideo(video, now).landmarks[0] || null;
        run.frames += 1;
        // A recorded video keeps its own clock, so a slow device still times it right
        const time = file ? video.currentTime * 1000 : now;
        const state = run.counter.push(
          landmarks,
          time,
          video.videoWidth / video.videoHeight,
        );
        drawBody(canvasRef.current, video, landmarks);

        if (state.status !== "hidden") lastSeen = time;
        lastSeen ??= time;
        const next = nextMessage(state, time - lastSeen);
        if (state.status === "counted") {
          const total = state.reps.length;
          setCount(total);
          if (soundRef.current)
            say(next === "Good rep" ? `${total}` : `${total}. ${next}`);
        } else if (next && next !== shown && soundRef.current) say(next);
        if (next && next !== shown) {
          shown = next;
          setMessage(next);
        }
      };
      tick();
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
      label="Squat check"
      onClose={onClose}
      keepOnBackdrop
      className="squat-panel"
    >
      <div className="squat-top">
        <h2>{stage === "done" ? "Your set" : "Squat check"}</h2>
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

      {stage === "intro" && (
        <div className="squat-intro">
          <SquatGuide />
          <div className="card-stack">
            <p className="squat-lead">
              Lean the phone on something at hip height, two or three big steps
              away. Turn side-on so it sees you from head to feet.
            </p>
            <p>
              You will hear each rep counted, with a tip if one is off. The
              video stays on this device and is not saved.
            </p>
            {error && (
              <p className="squat-error" role="alert">
                {error}
              </p>
            )}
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
                className="squat-file"
                onChange={(e) => {
                  const [file] = e.target.files;
                  if (file) start({ file });
                }}
              />
            </label>
            <p className="small">
              It cannot see a rounded back, so it is a helper and not a safety
              check for heavy squats.
            </p>
          </div>
        </div>
      )}

      {stage === "live" && (
        <>
          <div
            className="squat-view"
            data-mirror={!isFile && facing === "user"}
          >
            <video ref={videoRef} playsInline muted />
            <canvas ref={canvasRef} />
            <strong className="squat-count" aria-hidden="true">
              {count}
            </strong>
          </div>
          <p className="squat-message" role="status">
            {message}
          </p>
          <button type="button" className="btn btn-primary" onClick={finish}>
            Finish set
          </button>
        </>
      )}

      {stage === "done" && (
        <div className="squat-done">
          {result.count ? (
            <>
              <strong className="squat-total">
                {result.good} of {result.count}
              </strong>
              <p className="squat-lead">
                good reps. Next set: {result.tip.toLowerCase()}.
              </p>
              <ol className="squat-reps">
                {result.reps.map((rep, i) => (
                  <li key={i} data-good={rep.note === "Good rep"}>
                    <strong>{i + 1}</strong>
                    <span>{rep.note}</span>
                    <span>
                      {rep.lowerSec.toFixed(1)}s down, {rep.riseSec.toFixed(1)}s
                      up
                    </span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="squat-lead">
              No full squats were counted. Stand side-on with your head and feet
              in the picture, start standing tall, and go down until your thighs
              are almost level.
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setStage("intro")}
          >
            Do another set
          </button>
          <p className="small">
            This set is not saved to your workouts. Your device checked{" "}
            {result.speed} pictures a second.
          </p>
        </div>
      )}
    </Modal>
  );
}
