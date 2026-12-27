import React, { useId } from "react";
import { motion } from "framer-motion";

/** Tab row with a sliding highlight. `options` is [{ key, label }]. */
export function Segmented({ label, options, value, onChange, compact }) {
  const id = useId();
  return (
    <div
      className={`segmented ${compact ? "compact" : ""}`}
      role="group"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          className={value === o.key ? "active" : ""}
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
        >
          {value === o.key && (
            <motion.span
              layoutId={id}
              className="segmented-pill"
              transition={{ type: "spring", stiffness: 420, damping: 36 }}
            />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}
