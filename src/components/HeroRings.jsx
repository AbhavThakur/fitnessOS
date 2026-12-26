import React from "react";
import { motion } from "framer-motion";

/**
 * Animated concentric activity rings (Apple Fitness × Bevel aesthetic).
 * Rings: Outer = Gym / Strength, Middle = Badminton / Court, Inner = Monthly Trek.
 */
export function HeroRings({
  rings = [],
  size = 168,
  centerLabel,
  centerValue,
  auraColor = "#ffb82e",
}) {
  const cx = size / 2;
  const cy = size / 2;
  const stroke = Math.round(size * 0.075);
  const gap = Math.round(size * 0.03);

  return (
    <div
      style={{ position: "relative", width: size, height: size, flexShrink: 0 }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: "rotate(-90deg)" }}
      >
        <defs>
          {rings.map((ring, idx) => (
            <linearGradient
              key={idx}
              id={`ringGrad-${idx}`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor={ring.color} />
              <stop offset="100%" stopColor={ring.colorEnd || ring.color} />
            </linearGradient>
          ))}
        </defs>

        {rings.map((ring, idx) => {
          const r = cx - stroke / 2 - idx * (stroke + gap) - 2;
          const c = 2 * Math.PI * r;
          const clamped = Math.max(0, Math.min(100, Number(ring.pct) || 0));
          const targetOffset = c - (clamped / 100) * c;

          return (
            <g key={ring.label}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={ring.color}
                strokeOpacity={0.14}
                strokeWidth={stroke}
              />
              <motion.circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={`url(#ringGrad-${idx})`}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                initial={{ strokeDashoffset: c }}
                animate={{ strokeDashoffset: targetOffset }}
                transition={{
                  duration: 0.9,
                  delay: idx * 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  filter:
                    clamped > 0
                      ? `drop-shadow(0 0 6px ${ring.color}66)`
                      : "none",
                }}
              />
            </g>
          );
        })}
      </svg>

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          pointerEvents: "none",
        }}
      >
        <div
          className="kpi-num-md"
          style={{ color: auraColor, fontSize: size * 0.16 }}
        >
          {centerValue}
        </div>
        {centerLabel && (
          <div className="tiny muted" style={{ fontWeight: 600, marginTop: 2 }}>
            {centerLabel}
          </div>
        )}
      </div>
    </div>
  );
}
