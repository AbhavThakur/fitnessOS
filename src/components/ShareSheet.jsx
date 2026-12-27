import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image as ImageIcon, Video, X } from "lucide-react";
import { PERIODS, shareSummary } from "../lib/share";
import {
  CARD_HEIGHT,
  CARD_SECONDS,
  CARD_WIDTH,
  drawCard,
} from "../lib/shareCard";
import { Athlete } from "./Athlete";
import { Modal } from "./Modal";
import { Segmented } from "./Segmented";

// WhatsApp plays mp4; a browser that cannot record it still shares the picture
const videoType = () =>
  window.MediaRecorder &&
  ["video/mp4;codecs=avc1", "video/mp4"].find((type) =>
    MediaRecorder.isTypeSupported(type),
  );

const loadFigure = (svg) =>
  new Promise((resolve) => {
    const copy = svg.cloneNode(true);
    copy.setAttribute("width", "400");
    copy.setAttribute("height", "460");
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  });

export function ShareSheet({ data, onToast, onClose }) {
  const [period, setPeriod] = useState("week");
  const [made, setMade] = useState({});
  const canvasRef = useRef(null);
  const figureRef = useRef(null);
  const summary = useMemo(
    () => shareSummary({ ...data, period }),
    [data, period],
  );
  const files = made.summary === summary ? made : {};

  // Both files are made while the preview plays, because sharing must follow the tap at once
  useEffect(() => {
    if (!summary) return undefined;
    let isStopped = false;
    let frame;
    let recorder;
    const keep = (patch) =>
      !isStopped &&
      setMade((was) => ({
        ...(was.summary === summary ? was : { summary }),
        ...patch,
      }));

    const play = async () => {
      const figure = await loadFigure(figureRef.current.querySelector("svg"));
      await document.fonts.load("900 100px Archivo").catch(() => null);
      if (isStopped) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      const isStill = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const type = videoType();
      drawCard(ctx, summary, figure, isStill ? CARD_SECONDS : 0);
      if (type && !isStill) {
        const chunks = [];
        recorder = new MediaRecorder(canvas.captureStream(30), {
          mimeType: type,
          videoBitsPerSecond: 4_000_000,
        });
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = () =>
          keep({
            video: new File(chunks, "fitnessos.mp4", { type: "video/mp4" }),
          });
        recorder.start();
      }
      const begin = performance.now();
      const tick = (now) => {
        const t = isStill
          ? CARD_SECONDS
          : Math.min(CARD_SECONDS, (now - begin) / 1000);
        drawCard(ctx, summary, figure, t);
        if (t < CARD_SECONDS) {
          frame = requestAnimationFrame(tick);
          return;
        }
        canvas.toBlob(
          (blob) =>
            keep({
              picture: new File([blob], "fitnessos.png", { type: "image/png" }),
            }),
          "image/png",
        );
        if (recorder?.state === "recording") recorder.stop();
      };
      frame = requestAnimationFrame(tick);
    };
    play();

    return () => {
      isStopped = true;
      cancelAnimationFrame(frame);
      if (recorder?.state === "recording") recorder.stop();
    };
  }, [summary]);

  const share = async (file) => {
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      onToast("Saved to your downloads. Send it from there.", "success");
    } catch (err) {
      if (err.name !== "AbortError") onToast("Could not share it.", "error");
    }
  };

  return (
    <Modal label="Share my progress" onClose={onClose}>
      <div className="row-between">
        <h2>Share my progress</h2>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <Segmented
        label="Time to share"
        options={PERIODS}
        value={period}
        onChange={setPeriod}
      />
      <div ref={figureRef} hidden>
        <Athlete place="stand" muscles={[]} />
      </div>
      {summary ? (
        <>
          <canvas
            ref={canvasRef}
            className="share-card"
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            role="img"
            aria-label={`${summary.title}: ${summary.days} days moving, ${summary.workouts} workouts, ${summary.walks} walks`}
          />
          <div className="row-wrap">
            {videoType() && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!files.video}
                onClick={() => share(files.video)}
              >
                <Video size={17} />{" "}
                {files.video ? "Share video" : "Making the video…"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!files.picture}
              onClick={() => share(files.picture)}
            >
              <ImageIcon size={17} /> Share picture
            </button>
          </div>
          <p className="small muted">
            Weight, sleep and heart rate are never on it.
          </p>
        </>
      ) : (
        <p>Nothing to share for this {period} yet. Log a workout or a walk.</p>
      )}
    </Modal>
  );
}
