import React, { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import { PlayCircle } from "lucide-react";
import { DEMOS } from "../lib/demos";

// Loaded on first use, because the 3D library is large
const DemoSheet = lazy(() =>
  import("./DemoSheet").then((m) => ({ default: m.DemoSheet })),
);

/** `asName` shows the exercise name itself as the link, for lists. */
export function HowToLink({ slug, name, asName = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const id = DEMOS[slug];
  if (!id) return asName ? <span>{name}</span> : null;
  return (
    <>
      <button
        type="button"
        className={asName ? "how-link as-name" : "how-link"}
        aria-label={`See how to do ${name} in 3D`}
        onClick={() => setIsOpen(true)}
      >
        {asName && name}
        <PlayCircle size={15} />
        {!asName && " See how in 3D"}
      </button>
      {isOpen &&
        createPortal(
          <Suspense fallback={null}>
            <DemoSheet name={name} id={id} onClose={() => setIsOpen(false)} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
