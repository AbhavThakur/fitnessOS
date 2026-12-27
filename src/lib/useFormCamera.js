import { useEffect, useRef, useState } from "react";
import {
  createHoldTimer,
  createRepCounter,
  isTurnedRight,
  summariseSet,
} from "./form";
import { getPoseDetector } from "./pose";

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
const CHEER = ["Set done", "Last one", "Two more"];
const NO_STANCE = { isSeen: false, isTurned: false };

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

/** Keeps the screen on while `isOn`, also after a switch to another app and back. */
export function useWakeLock(isOn) {
  useEffect(() => {
    if (!isOn || !navigator.wakeLock) return undefined;
    let lock = null;
    let isOver = false;
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        .request("screen")
        .then((next) => {
          if (isOver) next.release();
          else lock = next;
        })
        .catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      isOver = true;
      document.removeEventListener("visibilitychange", ask);
      lock?.release().catch(() => {});
    };
  }, [isOn]);
}

/**
 * Films, counts and coaches one set at a time.
 * `keepOpen` leaves the camera on between sets, so the next one starts without a tap.
 */
export function useFormCamera({ onDone, onError, keepOpen = false }) {
  const [error, setError] = useState(null);
  const [facing, setFacing] = useState("user");
  const [isFile, setIsFile] = useState(false);
  const [hasSound, setHasSound] = useState(true);
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("");
  const [stance, setStance] = useState(NO_STANCE);
  const [lastRep, setLastRep] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const runRef = useRef(null);
  const streamRef = useRef(null);
  const soundRef = useRef(true);
  const handlers = useRef({});

  useEffect(() => {
    handlers.current = { onDone, onError };
  });

  const say = (text, { afterLast = false } = {}) => {
    if (!soundRef.current || !("speechSynthesis" in window)) return;
    if (!afterLast) window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const endRun = () => {
    const run = runRef.current;
    runRef.current = null;
    run?.stopFrames?.();
    if (run?.url) URL.revokeObjectURL(run.url);
    return run;
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const stop = () => {
    endRun();
    closeCamera();
  };

  useEffect(
    () => () => {
      stop();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const finish = () => {
    const run = endRun();
    if (!run) return;
    if (!keepOpen) closeCamera();
    const elapsed = run.startedAt ? performance.now() - run.startedAt : 0;
    const base = {
      startedAt: Date.now() - elapsed,
      speed: Math.round(run.frames / Math.max(1, elapsed / 1000)),
    };
    if (run.move.hold) {
      const { seconds, straight } = run.counter.seconds();
      handlers.current.onDone({ ...base, count: seconds, straight });
    } else {
      const { reps } = run.counter;
      handlers.current.onDone({
        ...base,
        count: 0,
        ...summariseSet(reps),
        reps: [...reps],
      });
    }
  };

  /** Shows a message once, and says it. */
  const createSpeaker = () => {
    let shown = null;
    return (text, spoken = text) => {
      if (!text || text === shown) return;
      shown = text;
      setMessage(text);
      say(spoken);
    };
  };

  const createRepHandler = (move, goal) => {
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
        const cheer = goal ? CHEER[goal - total] : null;
        setCount(total);
        setLastRep({
          good: state.reps.filter((r) => r.note === "Good rep").length,
          lowerSec,
        });
        setMessage(isGood && cheer ? cheer : note);
        say([total, !isGood && note, cheer].filter(Boolean).join(". "));
        tell(null);
        if (total === goal) finish();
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

  const createHoldHandler = (move, goal) => {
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

  const start = async ({ move, target, file = null, camera = facing }) => {
    endRun();
    const isOpen =
      camera === facing &&
      streamRef.current?.getTracks()[0]?.readyState === "live";
    if (file || !isOpen) closeCamera();
    const run = {
      move,
      target,
      counter: move.hold ? createHoldTimer(move) : createRepCounter(move),
      frames: 0,
    };
    runRef.current = run;
    const isStale = () => runRef.current !== run;
    setError(null);
    setCount(0);
    setLastRep(null);
    setStance(NO_STANCE);
    setMessage("Getting ready…");
    setIsFile(Boolean(file));
    setFacing(camera);
    // iPhones only allow speech later if it was first used during a tap
    say(" ", { afterLast: true });

    try {
      if (!file && !streamRef.current) {
        const stream = await openCamera(camera);
        if (isStale())
          return stream.getTracks().forEach((track) => track.stop());
        streamRef.current = stream;
      }
      const detector = await getPoseDetector();
      // The video element only exists once the live screen has been painted
      do await new Promise(requestAnimationFrame);
      while (!videoRef.current && !isStale());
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
        video.srcObject = streamRef.current;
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

      run.startedAt = performance.now();
      // A recorded video is always checked to its end
      const goal = file ? null : target;
      const handle = move.hold
        ? createHoldHandler(move, goal)
        : createRepHandler(move, goal);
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
      handlers.current.onError();
    }
    return undefined;
  };

  const switchCamera = () => {
    const run = runRef.current;
    if (run)
      start({
        move: run.move,
        target: run.target,
        camera: facing === "user" ? "environment" : "user",
      });
  };

  const toggleSound = () => {
    soundRef.current = !hasSound;
    setHasSound(!hasSound);
    if (hasSound) window.speechSynthesis?.cancel();
  };

  return {
    videoRef,
    canvasRef,
    error,
    clearError: () => setError(null),
    facing,
    isFile,
    hasSound,
    count,
    message,
    stance,
    lastRep,
    say,
    start,
    stop,
    finish,
    switchCamera,
    toggleSound,
  };
}
