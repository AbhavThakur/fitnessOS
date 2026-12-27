import React from "react";
import { PlayCircle } from "lucide-react";
import { useFigure } from "../lib/avatar";
import { demoUrl } from "../lib/demos";

/** `asName` shows the exercise name itself as the link, for lists. */
export function HowToLink({ slug, name, asName = false }) {
  const url = demoUrl(slug, useFigure().isWoman);
  if (!url) return asName ? <span>{name}</span> : null;
  return (
    <a
      className={asName ? "how-link as-name" : "how-link"}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`See how to do ${name} in 3D (opens a new tab)`}
    >
      {asName && name}
      <PlayCircle size={15} />
      {!asName && " See how in 3D"}
    </a>
  );
}
