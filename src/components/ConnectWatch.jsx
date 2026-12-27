import React, { useEffect, useState } from "react";
import { Link2, RefreshCw } from "lucide-react";
import {
  fitbitAction,
  intervalsConnect,
  intervalsDisconnect,
  watchStatus,
  watchSync,
} from "../lib/supabase";
import { takeGoogleReturn } from "../lib/googleReturn";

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
    text: "Connects through your Google account.",
  },
];

export function ConnectWatch({ onToast, onSynced, onChange }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [tracker, setTracker] = useState("");
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    let isActive = true;
    watchStatus()
      .then((res) => isActive && setInfo(res))
      .catch((err) => isActive && setError(err.message || "Try again later."));
    return () => {
      isActive = false;
    };
  }, []);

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

  const sync = async (service) => {
    const res = await watchSync(service);
    setInfo((was) => ({ ...was, lastSyncedAt: res.lastSyncedAt }));
    onToast(
      `Got ${res.activitiesCount} activities and ${res.wellnessCount} days of sleep and recovery.`,
      "success",
    );
    if (res.isPartial)
      setError(
        "Google did not share everything. To get the rest, disconnect, connect again and tick all the boxes.",
      );
    await onSynced(res.lastSyncedAt);
  };

  const finishConnect = async (service) => {
    setInfo((was) => ({
      ...was,
      connected: true,
      service,
      lastSyncedAt: null,
    }));
    onChange?.(true);
    await sync(service);
  };

  // Google sends people back to the app with an answer, once per sign-in
  const isLoaded = Boolean(info);
  useEffect(() => {
    const answer = isLoaded && takeGoogleReturn();
    if (!answer) return;
    setTracker("fitbit");
    run(async () => {
      if (!answer.code) throw new Error("Google sign-in was cancelled.");
      await fitbitAction("finish", { state: answer.state, code: answer.code });
      await finishConnect("fitbit");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded]);

  const openGoogle = () =>
    run(async () => {
      const { url } = await fitbitAction("start", {
        redirectUri: `${window.location.origin}/`,
      });
      window.location.assign(url);
    });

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
      await finishConnect("intervals");
    });

  const disconnect = () =>
    run(async () => {
      if (info.service === "fitbit") await fitbitAction("disconnect");
      else await intervalsDisconnect();
      setInfo(await watchStatus());
      onChange?.(false);
      onToast("Watch disconnected. The data you have stays here.", "info");
    });

  const errorBox = error && (
    <p className="banner error" role="alert">
      {error}
    </p>
  );

  if (!info)
    return error ? (
      <p>
        The watch connection is not available right now. You can log everything
        by hand and try again later.
      </p>
    ) : (
      <p className="muted">Checking…</p>
    );

  if (info.connected)
    return (
      <>
        <p>
          Connected through{" "}
          {info.service === "fitbit" ? "Google Health" : "Intervals.icu"}.{" "}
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
            onClick={() => run(() => sync(info.service))}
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
              <span className="small muted">
                {t.key === "fitbit" && !info.isFitbitReady
                  ? "Through the Health Sync app and Intervals.icu."
                  : t.text}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      {tracker === "fitbit" && info.isFitbitReady && (
        <>
          <ol className="how-to">
            <li>
              Open the Google Health app on your phone and sign in with your
              personal Google account.
            </li>
            <li>
              Tap the button below, choose the same account and tick all the
              boxes.
            </li>
            <li>
              Google may say it has not checked this app. Tap “Advanced”, then
              “Go to fitnessOS”.
            </li>
          </ol>
          <p className="small muted">
            fitnessOS reads your workouts, steps, sleep and heart rate. It
            cannot change anything in your Google account.
          </p>
          {errorBox}
          <button
            type="button"
            className="btn btn-primary"
            disabled={isBusy}
            onClick={openGoogle}
          >
            <Link2 size={17} /> {isBusy ? "Connecting…" : "Connect with Google"}
          </button>
        </>
      )}

      {tracker === "fitbit" && !info.isFitbitReady && (
        <p>
          Intervals.icu cannot read Fitbit by itself, so another app passes the
          data on. It is free for about a week, then paid. Without it, log your
          weight, walks and workouts by hand.
        </p>
      )}

      {tracker && !(tracker === "fitbit" && info.isFitbitReady) && (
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
              {tracker === "fitbit"
                ? "Install Health Sync on your phone. In it, take data from Fitbit and send it to Intervals.icu."
                : (
                  <>
                    Open its{" "}
                    <a
                      href="https://intervals.icu/settings"
                      target="_blank"
                      rel="noreferrer"
                    >
                      settings
                    </a>{" "}
                    and connect the app of your watch.
                  </>
                )}
            </li>
            <li>
              On Intervals.icu, open{" "}
              <a
                href="https://intervals.icu/settings"
                target="_blank"
                rel="noreferrer"
              >
                settings
              </a>
              . Near the bottom, under Developer Settings, create an API key and
              copy it.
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
