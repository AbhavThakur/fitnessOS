import React, { useState, useRef } from "react";
import { X, Upload } from "lucide-react";
import { BUILT_IN_ACTIVITY_TYPES, getActivityMeta } from "../data/defaults";
import { parseGpx, routeToSvgPoints } from "../lib/gpx";

function toLocalInputValue(iso) {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ActivityLogModal({
  open,
  initialType = "badminton",
  customTypes = [],
  existingActivity = null,
  onSave,
  onClose,
}) {
  const initMeta = existingActivity?.metadata || {};
  const [activityType, setActivityType] = useState(
    existingActivity?.activity_type || initialType,
  );
  const [customTypeName, setCustomTypeName] = useState("");
  const [title, setTitle] = useState(existingActivity?.title || "");
  const [startedAt, setStartedAt] = useState(
    toLocalInputValue(existingActivity?.started_at),
  );
  const [durationMin, setDurationMin] = useState(
    existingActivity?.duration_sec
      ? Math.round(existingActivity.duration_sec / 60)
      : initialType === "trekking"
        ? 180
        : 60,
  );
  const [distanceKm, setDistanceKm] = useState(
    existingActivity?.distance_km ?? "",
  );
  const [elevationM, setElevationM] = useState(
    existingActivity?.elevation_gain_m ?? "",
  );
  const [calories, setCalories] = useState(existingActivity?.calories ?? "");
  const [avgHr, setAvgHr] = useState(existingActivity?.avg_hr ?? "");
  const [peakHr, setPeakHr] = useState(existingActivity?.peak_hr ?? "");
  const [effort, setEffort] = useState(existingActivity?.effort ?? 3);
  const [notes, setNotes] = useState(existingActivity?.notes || "");
  // Badminton-specific optional fields
  const [opponent, setOpponent] = useState(initMeta.opponent || "");
  const [score, setScore] = useState(initMeta.score || "");
  const [result, setResult] = useState(initMeta.result || "");
  // GPX imported route
  const [routePoints, setRoutePoints] = useState(
    existingActivity?.route_points || null,
  );
  const [source, setSource] = useState(existingActivity?.source || "manual");
  const [gpxError, setGpxError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  if (!open) return null;

  const allTypes = [
    ...BUILT_IN_ACTIVITY_TYPES.filter((t) => t.key !== "gym"),
    ...(customTypes || []).filter(
      (c) => !BUILT_IN_ACTIVITY_TYPES.some((b) => b.key === c.key),
    ),
  ];
  const resolvedType =
    activityType === "__custom__"
      ? customTypeName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_") || "custom"
      : activityType;
  const meta = getActivityMeta(resolvedType, customTypes);

  const handleGpxFile = async (e) => {
    setGpxError("");
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseGpx(text);
      if (!title.trim()) setTitle(parsed.title);
      setStartedAt(toLocalInputValue(parsed.started_at));
      if (parsed.duration_sec > 0)
        setDurationMin(Math.round(parsed.duration_sec / 60));
      setDistanceKm(parsed.distance_km);
      setElevationM(parsed.elevation_gain_m);
      if (parsed.avg_hr) setAvgHr(parsed.avg_hr);
      if (parsed.peak_hr) setPeakHr(parsed.peak_hr);
      setRoutePoints(parsed.route_points);
      setSource("gpx");
    } catch (err) {
      setGpxError(err.message || "Could not parse GPX file.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const finalTitle = title.trim() || `${meta.label} Session`;
      const { opponent: _o, score: _s, result: _r, ...otherMeta } = initMeta;
      const metadata =
        resolvedType === "badminton"
          ? {
              ...otherMeta,
              ...(opponent.trim() ? { opponent: opponent.trim() } : {}),
              ...(score.trim() ? { score: score.trim() } : {}),
              ...(result ? { result } : {}),
            }
          : initMeta;

      await onSave({
        id: existingActivity?.id,
        activity_type: resolvedType,
        customTypeLabel:
          activityType === "__custom__" ? customTypeName.trim() : null,
        title: finalTitle,
        started_at: new Date(startedAt).toISOString(),
        duration_sec: Math.max(0, Math.round((Number(durationMin) || 0) * 60)),
        distance_km: distanceKm === "" ? null : Number(distanceKm),
        elevation_gain_m:
          elevationM === "" ? null : Math.round(Number(elevationM)),
        calories: calories === "" ? null : Math.round(Number(calories)),
        avg_hr: avgHr === "" ? null : Math.round(Number(avgHr)),
        peak_hr: peakHr === "" ? null : Math.round(Number(peakHr)),
        effort: Number(effort) || null,
        notes: notes.trim(),
        metadata,
        route_points: routePoints,
        source,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const svgPoints = routePoints
    ? routeToSvgPoints(routePoints, 320, 100, 10)
    : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel stack" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <h3>{existingActivity ? "Edit Activity" : "Log Activity"}</h3>
            <div className="small muted">
              Badminton, trekking, runs, GPX import, or anything custom
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          {/* Activity Type Chips */}
          <div className="row-wrap">
            {allTypes.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`chip ${activityType === t.key ? "active" : ""}`}
                onClick={() => setActivityType(t.key)}
              >
                <span>{t.emoji}</span> {t.label}
              </button>
            ))}
            <button
              type="button"
              className={`chip ${activityType === "__custom__" ? "active" : ""}`}
              onClick={() => setActivityType("__custom__")}
            >
              + Custom
            </button>
          </div>

          {activityType === "__custom__" && (
            <div className="field">
              <label className="label" htmlFor="act-custom-type">
                Custom Activity Name
              </label>
              <input
                id="act-custom-type"
                className="input"
                placeholder="e.g. Cricket, Football, Mobility"
                value={customTypeName}
                onChange={(e) => setCustomTypeName(e.target.value)}
                required
              />
            </div>
          )}

          {/* GPX Importer for outdoor sports */}
          {(meta.hasDistance ||
            resolvedType === "trekking" ||
            resolvedType === "running" ||
            resolvedType === "cycling") && (
            <div className="card card-tight" style={{ background: "#0c0f16" }}>
              <div className="row-between" style={{ flexWrap: "wrap" }}>
                <div>
                  <div className="small" style={{ fontWeight: 600 }}>
                    Import .GPX from Amazfit / Strava / Komoot
                  </div>
                  <div className="tiny muted">
                    Auto-fills distance, elevation gain, duration, HR &amp;
                    route
                  </div>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".gpx,application/gpx+xml,text/xml"
                  onChange={handleGpxFile}
                  style={{ display: "none" }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={14} /> Upload GPX
                </button>
              </div>
              {gpxError && (
                <div
                  className="tiny"
                  style={{ color: "var(--danger)", marginTop: 8 }}
                >
                  {gpxError}
                </div>
              )}
              {svgPoints && (
                <div
                  style={{
                    marginTop: 10,
                    borderRadius: 10,
                    background: "rgba(20,184,166,0.06)",
                    border: "1px solid rgba(20,184,166,0.25)",
                    padding: 8,
                  }}
                >
                  <svg
                    viewBox="0 0 320 100"
                    style={{ width: "100%", height: 90, display: "block" }}
                  >
                    <polyline
                      points={svgPoints}
                      fill="none"
                      stroke="#14b8a6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="tiny muted" style={{ textAlign: "center" }}>
                    GPX route parsed ({routePoints.length} preview pts)
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="act-title">
              Title / Trail Name
            </label>
            <input
              id="act-title"
              className="input"
              placeholder={
                resolvedType === "trekking"
                  ? "e.g. Rajmachi Fort Trek"
                  : resolvedType === "badminton"
                    ? "e.g. Evening Singles"
                    : `${meta.label} Session`
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label className="label" htmlFor="act-date">
                Date &amp; Time
              </label>
              <input
                id="act-date"
                className="input"
                type="datetime-local"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="act-dur">
                Duration (min)
              </label>
              <input
                id="act-dur"
                className="input mono"
                type="number"
                min="0"
                step="1"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label className="label" htmlFor="act-dist">
                Distance (km, optional)
              </label>
              <input
                id="act-dist"
                className="input mono"
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 12.4"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="act-ele">
                Elevation Gain (m, optional)
              </label>
              <input
                id="act-ele"
                className="input mono"
                type="number"
                min="0"
                step="1"
                placeholder="e.g. 640"
                value={elevationM}
                onChange={(e) => setElevationM(e.target.value)}
              />
            </div>
          </div>

          <div className="grid-3" style={{ gap: 10 }}>
            <div className="field">
              <label className="label" htmlFor="act-avghr">
                Avg HR (bpm)
              </label>
              <input
                id="act-avghr"
                className="input mono"
                type="number"
                min="30"
                max="240"
                placeholder="—"
                value={avgHr}
                onChange={(e) => setAvgHr(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="act-peakhr">
                Peak HR (bpm)
              </label>
              <input
                id="act-peakhr"
                className="input mono"
                type="number"
                min="30"
                max="240"
                placeholder="—"
                value={peakHr}
                onChange={(e) => setPeakHr(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="act-cal">
                Calories
              </label>
              <input
                id="act-cal"
                className="input mono"
                type="number"
                min="0"
                placeholder="—"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            </div>
          </div>

          {resolvedType === "badminton" && (
            <div className="card card-tight" style={{ background: "#0c0f16" }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                Optional Match Details
              </div>
              <div className="grid-3" style={{ gap: 8 }}>
                <input
                  className="input"
                  placeholder="Opponent"
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                />
                <input
                  className="input mono"
                  placeholder="Score e.g. 21-17"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                />
                <select
                  className="select"
                  value={result}
                  onChange={(e) => setResult(e.target.value)}
                >
                  <option value="">Casual / N/A</option>
                  <option value="win">Win</option>
                  <option value="loss">Loss</option>
                </select>
              </div>
            </div>
          )}

          <div className="field">
            <label className="label">Effort (1 = Easy, 5 = All-out)</label>
            <div className="row" style={{ gap: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${Number(effort) === n ? "active" : ""}`}
                  style={{ flex: 1, justifyContent: "center" }}
                  onClick={() => setEffort(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="act-notes">
              Notes (optional)
            </label>
            <textarea
              id="act-notes"
              className="textarea"
              placeholder="Weather, soreness, trail highlights, court notes…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div
            className="row"
            style={{ justifyContent: "flex-end", marginTop: 6 }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? "Saving…"
                : existingActivity
                  ? "Save Changes"
                  : `Save ${meta.label}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
