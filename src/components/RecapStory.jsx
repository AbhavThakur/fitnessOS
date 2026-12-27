import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Share2, X } from "lucide-react";
import { motion } from "framer-motion";
import { formatDuration } from "../lib/metrics";
import { Modal } from "./Modal";
import { Art } from "./Art";

export function RecapStory({ recap, tone, onToast, onClose }) {
  const [index, setIndex] = useState(0);
  const slide = recap.slides[index];
  const isLast = index === recap.slides.length - 1;
  const longest = slide.bars && Math.max(...slide.bars.map((b) => b.minutes));

  const next = () => (isLast ? onClose() : setIndex(index + 1));
  const back = () => setIndex(Math.max(0, index - 1));

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "ArrowRight" && !isLast) setIndex((i) => i + 1);
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isLast]);

  const share = async () => {
    const text = `${recap.title}\n${recap.summary}`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        onToast("Recap copied.", "success");
      }
    } catch (err) {
      if (err.name !== "AbortError") onToast("Could not share it.", "error");
    }
  };

  return (
    <Modal
      label={`${recap.title} recap`}
      onClose={onClose}
      className={`story-panel tone-${tone}`}
    >
      <div className="story-progress" aria-hidden="true">
        {recap.slides.map((s, i) => (
          <span key={s.id} className={i <= index ? "done" : ""} />
        ))}
      </div>
      <div className="row-between">
        <span className="small">
          {index + 1} of {recap.slides.length}
        </span>
        <div className="row" style={{ gap: 4 }}>
          <button
            type="button"
            className="story-button"
            onClick={share}
            aria-label="Share recap"
          >
            <Share2 size={18} />
          </button>
          <button
            type="button"
            className="story-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <motion.div
        key={slide.id}
        className="story-slide"
        aria-live="polite"
        initial={{ opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="story-kicker">{slide.kicker}</div>
        <div className="story-value">{slide.value}</div>
        {slide.bars?.map((bar) => (
          <div key={bar.label} className="story-bar">
            <div className="row-between">
              <span className="row">
                <Art name={bar.key} /> {bar.label} × {bar.count}
              </span>
              <strong>{formatDuration(bar.minutes * 60)}</strong>
            </div>
            <div className="story-track">
              <motion.span
                initial={{ width: 0 }}
                animate={{ width: `${(bar.minutes / longest) * 100}%` }}
                transition={{ duration: 0.6, delay: 0.15 }}
              />
            </div>
          </div>
        ))}
        {slide.text && <p className="story-text">{slide.text}</p>}
      </motion.div>

      <div className="row-between">
        <button
          type="button"
          className="story-button"
          onClick={back}
          disabled={index === 0}
          aria-label="Previous"
        >
          <ChevronLeft size={22} />
        </button>
        <button type="button" className="story-next" onClick={next}>
          {isLast ? "Done" : "Next"}
          {!isLast && <ChevronRight size={18} />}
        </button>
      </div>
    </Modal>
  );
}
