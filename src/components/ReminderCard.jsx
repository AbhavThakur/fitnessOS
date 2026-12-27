import React, { useEffect, useState } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { thisDevice } from "../lib/install";
import {
  canPush,
  currentSubscription,
  DEFAULT_HOUR,
  forgetDevice,
  turnOn,
} from "../lib/push";
import { loadReminder, reminderAction, updateReminder } from "../lib/supabase";
import { Segmented } from "./Segmented";

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
const TONES = [
  { key: "playful", label: "Playful" },
  { key: "gentle", label: "Gentle" },
];
const clock = (hour) =>
  new Date(2000, 0, 1, hour).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

export function ReminderCard({ onToast }) {
  const [info, setInfo] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!canPush()) return undefined;
    let isActive = true;
    (async () => {
      const { publicKey } = await reminderAction("key");
      const subscription = await currentSubscription();
      const saved = subscription
        ? await loadReminder(subscription.endpoint)
        : null;
      if (isActive)
        setInfo({
          publicKey,
          endpoint: saved ? subscription.endpoint : null,
          hour: saved?.remind_hour ?? DEFAULT_HOUR,
          tone: saved?.tone ?? "playful",
        });
    })().catch(() => isActive && setInfo({ publicKey: null }));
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

  const enable = () =>
    run(async () => {
      await turnOn(info.publicKey, info);
      const subscription = await currentSubscription();
      setInfo((was) => ({ ...was, endpoint: subscription.endpoint }));
      onToast("Reminders are on for this device.", "success");
    });

  const disable = () =>
    run(async () => {
      await forgetDevice();
      setInfo((was) => ({ ...was, endpoint: null }));
      onToast("Reminders are off for this device.", "info");
    });

  const change = (patch) =>
    run(async () => {
      if (info.endpoint)
        await updateReminder(info.endpoint, {
          remind_hour: patch.hour ?? info.hour,
          tone: patch.tone ?? info.tone,
        });
      setInfo((was) => ({ ...was, ...patch }));
    });

  if (!canPush())
    return (
      <p>
        {thisDevice() === "ios"
          ? "On iPhone, add fitnessOS to your Home Screen first. Then open it from there and turn reminders on."
          : "This browser cannot show reminders."}
      </p>
    );
  if (!info) return <p className="muted">Checking…</p>;
  if (!info.publicKey)
    return <p>Reminders are not ready yet. Try again later.</p>;

  return (
    <>
      <p>
        One message a day at most, only when it is useful: a nudge, a rest day
        or a pat on the back. This setting is for this device only.
      </p>
      <div className="field">
        <label className="label" htmlFor="reminder-time">
          Time
        </label>
        <select
          id="reminder-time"
          className="input"
          value={info.hour}
          disabled={isBusy}
          onChange={(e) => change({ hour: Number(e.target.value) })}
        >
          {HOURS.map((hour) => (
            <option key={hour} value={hour}>
              {clock(hour)}
            </option>
          ))}
        </select>
      </div>
      <Segmented
        label="How it talks to you"
        options={TONES}
        value={info.tone}
        onChange={(tone) => change({ tone })}
      />
      {error && (
        <p className="banner error" role="alert">
          {error}
        </p>
      )}
      <div className="row-wrap">
        {info.endpoint ? (
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isBusy}
              onClick={() =>
                run(async () => {
                  await reminderAction("test", { endpoint: info.endpoint });
                  onToast("Sent. It should show in a moment.", "success");
                })
              }
            >
              <Send size={16} /> Send a test
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={isBusy}
              onClick={disable}
            >
              <BellOff size={16} /> Turn off
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={isBusy}
            onClick={enable}
          >
            <Bell size={16} /> {isBusy ? "Turning on…" : "Turn on reminders"}
          </button>
        )}
      </div>
    </>
  );
}
