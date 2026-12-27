import React from "react";
import { motion } from "framer-motion";

/** Animated concentric rings, first ring outermost. */
export function HeroRings({ rings = [], size = 168 }) {
  const cx = size / 2;
  const cy = size / 2;
  const stroke = Math.round(size * 0.095);
  const gap = Math.round(size * 0.03);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ transform: "rotate(-90deg)", flexShrink: 0 }}
      aria-hidden="true"
    >
      {rings.map((ring, idx) => {
        const r = cx - stroke / 2 - idx * (stroke + gap) - 2;
        const c = 2 * Math.PI * r;
        const clamped = Math.max(0, Math.min(100, Number(ring.pct) || 0));
        const circle = {
          cx,
          cy,
          r,
          fill: "none",
          stroke: ring.color,
          strokeWidth: stroke,
        };
        return (
          <g key={ring.key}>
            <circle {...circle} strokeOpacity={0.16} />
            {clamped > 0 && (
              <motion.circle
                {...circle}
                strokeLinecap="round"
                strokeDasharray={c}
                initial={{ strokeDashoffset: c }}
                animate={{ strokeDashoffset: c - (clamped / 100) * c }}
                transition={{
                  duration: 0.9,
                  delay: idx * 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
