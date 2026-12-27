import React from "react";
import { airFor } from "../lib/scene";
import { Athlete } from "./Athlete";
import { Backdrop, Ground } from "./Backdrop";

/** The top of every tab except the Overview: a place, the page name and one true sentence. */
export function PageBanner({ place, title, text }) {
  const air = airFor(new Date());
  return (
    <section className="scene page-banner" data-place={place} data-air={air}>
      <div className="scene-view">
        {air === "night" && <div className="scene-stars" aria-hidden="true" />}
        <Backdrop place={place} wide />
      </div>
      <Ground place={place} />
      <div className="scene-stage">
        <Athlete place={place} muscles={[]} />
      </div>
      <div className="scene-words">
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
    </section>
  );
}
