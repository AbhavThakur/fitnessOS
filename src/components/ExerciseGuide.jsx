import React, { useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight } from "lucide-react";
import { DEMOS } from "../lib/demos";
import { MOVES } from "../lib/formMoves";
import { DemoViewer } from "./DemoViewer";

/** Every exercise with its 3D figure: find one, watch it, then try it. */
export function ExerciseGuide({ exercises, onCheck }) {
  const demos = exercises.filter((e) => DEMOS[e.slug]);
  const [slug, setSlug] = useState(demos[0]?.slug);
  const [query, setQuery] = useState("");
  const [part, setPart] = useState("All");
  const viewRef = useRef(null);

  const current = demos.find((e) => e.slug === slug) || demos[0];
  if (!current) return <p>No exercise here has a 3D view yet.</p>;

  const found = demos.filter(
    (e) =>
      (part === "All" || e.category === part) &&
      e.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const step = (by) => {
    const list = found.length > 0 ? found : demos;
    const at = list.findIndex((e) => e.slug === current.slug);
    setSlug(list[(at + by + list.length) % list.length].slug);
  };
  const choose = (next) => {
    setSlug(next);
    viewRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  return (
    <div className="guide">
      <section className="card card-stack guide-view" ref={viewRef}>
        <div className="row-between">
          <h2>{current.name}</h2>
          <div className="row" style={{ gap: 4 }}>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Previous exercise"
              onClick={() => step(-1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Next exercise"
              onClick={() => step(1)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <DemoViewer name={current.name} id={DEMOS[current.slug]} />
        {MOVES[current.slug] && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onCheck(current.slug)}
          >
            <Camera size={17} /> Check my form with the camera
          </button>
        )}
      </section>

      <section className="card card-stack guide-list">
        <input
          type="search"
          className="input"
          placeholder="Search exercises"
          aria-label="Search exercises"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="row-wrap" role="group" aria-label="Body part">
          {["All", ...new Set(demos.map((e) => e.category))].map((name) => (
            <button
              key={name}
              type="button"
              className={`chip ${part === name ? "active" : ""}`}
              aria-pressed={part === name}
              onClick={() => setPart(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <ul>
          {found.map((e) => (
            <li key={e.slug}>
              <button
                type="button"
                aria-current={e.slug === current.slug}
                onClick={() => choose(e.slug)}
              >
                <strong>{e.name}</strong>
                <span className="small muted">{e.category}</span>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="muted">Nothing matches.</li>}
        </ul>
      </section>
    </div>
  );
}
