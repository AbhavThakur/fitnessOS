import React, { useEffect, useState } from "react";
import { Link2, RefreshCw } from "lucide-react";
import {
  intervalsConnect,
  intervalsDisconnect,
  intervalsRunSync,
  intervalsStatus,
} from "../lib/supabase";

const TRACKERS = [
  {
    key: "watch",
    title: "Amazfit, Polar, Suunto, Coros, Huawei, Oura or WHOOP",
    text: "Connects through Intervals.icu, a free service.",
  },
  {
    key: "garmin",
    title: "Garmin",
    text: "Uses the same steps, but Intervals.icu may stop sharing Garmin data with other apps.",
  },
  {
    key: "fitbit",
    title: "Fitbit or Pixel Watch",
    text: "Not possible yet.",
  },
];

/** `initial` skips asking the server when the caller already knows the status. */
export function ConnectWatch({ initial = null, onToast, onSynced, onChange }) {
  const [info, setInfo] = useState(initial);
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [tracker, setTracker] = useState("");
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    if (initial) return undefined;
    let isActive = true;
    intervalsStatus()
      .then((res) => isActive && setInfo(res))
      .catch((err) => isActive && setError(err.message || "Try again later."));
    return () => {
      isActive = false;
    };
  }, [initial]);

  const run = async (action) => {
    setIsBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message || "Try again later.");
    } finally {
      setIsBusy(false);
    }
  };

  const sync = async () => {
    const res = await intervalsRunSync({ lookbackDays: 60 });
    setInfo((was) => ({
      ...was,
      connected: true,
      lastSyncedAt: res.lastSyncedAt,
    }));
    onToast(
      `Got ${res.activitiesCount} activities and ${res.wellnessCount} days of sleep and recovery.`,
      "success",
    );
    await onSynced(res.lastSyncedAt);
  };

  const connect = () =>
    run(async () => {
      try {
        await intervalsConnect(apiKey.trim(), "0");
      } catch (err) {
        if (!/rejected credentials/i.test(err.message)) throw err;
        throw new Error(
          "Intervals.icu did not accept this key. Copy it again and paste the whole key.",
          { cause: err },
        );
      }
      setApiKey("");
      setInfo({ connected: true, lastSyncedAt: null });
      onChange?.(true);
      await sync();
    });

  const disconnect = () =>
    run(async () => {
      await intervalsDisconnect();
      setInfo({ connected: false });
      onChange?.(false);
      onToast("Watch disconnected. The data you have stays here.", "info");
    });

  const errorBox = error && (
    <p className="banner error" role="alert">
      {error}
    </p>
  );

  if (!info) return errorBox || <p className="muted">Checking…</p>;

  if (info.connected)
    return (
      <>
        <p>
          Connected through Intervals.icu.{" "}
          {info.lastSyncedAt
            ? `Last update: ${new Date(info.lastSyncedAt).toLocaleString()}.`
            : isBusy
              ? "Getting your data…"
              : "No update yet."}
        </p>
        {errorBox}
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary"
            disabled={isBusy}
            onClick={() => run(sync)}
          >
            <RefreshCw size={16} /> {isBusy ? "Updating…" : "Update now"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isBusy}
            onClick={disconnect}
          >
            Disconnect
          </button>
        </div>
      </>
    );

  return (
    <form
      className="card-stack"
      onSubmit={(e) => {
        e.preventDefault();
        connect();
      }}
    >
      <p>
        Brings in your workouts, sleep, steps and resting heart rate by itself.
      </p>
      <fieldset className="plan-choices">
        <legend>Which one do you wear?</legend>
        {TRACKERS.map((t) => (
          <label key={t.key} className="list-item">
            <input
              type="radio"
              name="tracker"
              value={t.key}
              checked={tracker === t.key}
              onChange={() => setTracker(t.key)}
            />
            <span>
              <strong>{t.title}</strong>
              <span className="small muted">{t.text}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {tracker === "fitbit" && (
        <p>
          fitnessOS cannot read Fitbit data yet. Until then, log your weight,
          walks and workouts by hand. The camera and the workouts work without a
          watch.
        </p>
      )}

      {tracker && tracker !== "fitbit" && (
        <>
          <ol className="how-to">
            <li>
              Create a free account on{" "}
              <a
                href="https://intervals.icu/signup"
                target="_blank"
                rel="noreferrer"
              >
                Intervals.icu
              </a>
              .
            </li>
            <li>
              Open its{" "}
              <a
                href="https://intervals.icu/settings"
                target="_blank"
                rel="noreferrer"
              >
                settings
              </a>{" "}
              and connect the app of your watch.
            </li>
            <li>
              Near the bottom of that page, under Developer Settings, create an
              API key and copy it.
            </li>
            <li>Paste the key here. Do not share it with anyone else.</li>
          </ol>
          <div className="field">
            <label className="label" htmlFor="icu-key">
              API key
            </label>
            <input
              id="icu-key"
              className="input"
              type="password"
              autoComplete="off"
              required
              minLength={8}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>
          {errorBox}
          <button type="submit" className="btn btn-primary" disabled={isBusy}>
            <Link2 size={17} /> {isBusy ? "Connecting…" : "Connect"}
          </button>
        </>
      )}
    </form>
  );
}
