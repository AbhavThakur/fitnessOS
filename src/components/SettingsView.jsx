import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  KeyRound,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { todayIsoKey } from "../lib/coach";
import {
  createWatchToken,
  getEdgeFunctionUrl,
  listWatchTokens,
  revokeWatchToken,
} from "../lib/supabase";
import { Athlete } from "./Athlete";
import { AvatarSheet } from "./AvatarSheet";
import { ConnectWatch } from "./ConnectWatch";
import { DeleteAccount } from "./DeleteAccount";
import { InstallApp } from "./InstallApp";
import { PageBanner } from "./PageBanner";
import { ReminderCard } from "./ReminderCard";

const THIS_YEAR = new Date().getFullYear();
const shortDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

function WeightCard({ bodyScans, onSave, onDelete, onFullScan, onSeeAll }) {
  const today = todayIsoKey();
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState(today);
  const [isSaving, setIsSaving] = useState(false);
  const [latest] = bodyScans;

  const save = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        measured_at: (date === today
          ? new Date()
          : new Date(`${date}T12:00`)
        ).toISOString(),
        scan_type: "weigh_in",
        weight_kg: Number(weight),
      });
      setWeight("");
      setDate(today);
    } catch {
      // The app has already shown what went wrong, and the number stays in the box
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="card card-stack">
      <h2>Your weight</h2>
      {latest ? (
        <div>
          <div className="trend-value">{Number(latest.weight_kg)} kg</div>
          <p className="muted">Measured {shortDate(latest.measured_at)}</p>
        </div>
      ) : (
        <p>
          Add your weight to get your own protein and water targets, and to see
          how it changes.
        </p>
      )}
      <form className="card-stack" onSubmit={save}>
        <div className="grid-2" style={{ gap: 10 }}>
          <div className="field">
            <label className="label" htmlFor="set-weight">
              Weight (kg)
            </label>
            <input
              id="set-weight"
              className="input"
              type="number"
              inputMode="decimal"
              min="21"
              max="349"
              step="any"
              required
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="set-weight-date">
              Date
            </label>
            <input
              id="set-weight-date"
              className="input"
              type="date"
              max={today}
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        <div className="row-wrap">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            <Check size={17} /> {isSaving ? "Saving…" : "Save weight"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onFullScan}
          >
            Add body fat and muscle
          </button>
        </div>
      </form>
      {bodyScans.length > 0 && (
        <ul className="weight-log">
          {bodyScans.slice(0, 4).map((s) => (
            <li key={s.id}>
              <strong>{Number(s.weight_kg)} kg</strong>
              <span className="muted">{shortDate(s.measured_at)}</span>
              <button
                type="button"
                className="btn btn-ghost btn-icon-sm"
                aria-label={`Delete ${Number(s.weight_kg)} kg from ${shortDate(s.measured_at)}`}
                onClick={() => onDelete(s)}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {bodyScans.length > 1 && (
        <button type="button" className="btn btn-ghost" onClick={onSeeAll}>
          See the chart
        </button>
      )}
    </section>
  );
}

function AboutCard({ profile, onSave }) {
  const [form, setForm] = useState({
    display_name: profile?.display_name || "",
    height_cm: profile?.height_cm ?? "",
    birth_year: profile?.birth_year ?? "",
    sex: profile?.sex || "",
    preferred_gym_days: profile?.preferred_gym_days ?? 3,
    week_starts_on: profile?.week_starts_on || "monday",
  });
  const [isSaving, setIsSaving] = useState(false);
  const field = (key) => ({
    id: `set-${key}`,
    value: form[key],
    onChange: (e) => setForm((was) => ({ ...was, [key]: e.target.value })),
  });

  return (
    <form
      className="card card-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setIsSaving(true);
        await onSave({
          display_name: form.display_name.trim(),
          height_cm: Number(form.height_cm) || null,
          birth_year: Number(form.birth_year) || null,
          sex: form.sex || null,
          preferred_gym_days: Number(form.preferred_gym_days),
          week_starts_on: form.week_starts_on,
        });
        setIsSaving(false);
      }}
    >
      <h2>About you</h2>
      <div className="field">
        <label className="label" htmlFor="set-display_name">
          Name
        </label>
        <input
          className="input"
          required
          maxLength={60}
          {...field("display_name")}
        />
      </div>
      <div className="grid-2" style={{ gap: 10 }}>
        <div className="field">
          <label className="label" htmlFor="set-height_cm">
            Height (cm)
          </label>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            min="100"
            max="230"
            step="any"
            {...field("height_cm")}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="set-birth_year">
            Birth year
          </label>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={THIS_YEAR - 100}
            max={THIS_YEAR - 13}
            {...field("birth_year")}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="set-sex">
            Sex
          </label>
          <select className="select" {...field("sex")}>
            <option value="">Not set</option>
            <option value="F">Female</option>
            <option value="M">Male</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="set-week_starts_on">
            Week starts on
          </label>
          <select className="select" {...field("week_starts_on")}>
            <option value="monday">Monday</option>
            <option value="sunday">Sunday</option>
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="set-preferred_gym_days">
            Workouts a week
          </label>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min="1"
            max="7"
            required
            {...field("preferred_gym_days")}
          />
        </div>
      </div>
      <button
        type="submit"
        className="btn btn-primary"
        style={{ alignSelf: "flex-start" }}
        disabled={isSaving}
      >
        <Check size={17} /> {isSaving ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

function BackupCard({ lastBackupAt, onExport, onRestore }) {
  const [isBusy, setIsBusy] = useState(false);
  const fileRef = useRef(null);
  const run = async (action) => {
    setIsBusy(true);
    await action();
    setIsBusy(false);
  };
  return (
    <section className="card card-stack">
      <h2>Your data</h2>
      <p>
        Download a copy about once a month.{" "}
        {lastBackupAt
          ? `The last copy from this device is from ${shortDate(lastBackupAt)}.`
          : "There is no copy from this device yet."}
      </p>
      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-primary"
          disabled={isBusy}
          onClick={() => run(onExport)}
        >
          <Download size={16} /> {isBusy ? "Working…" : "Download a copy"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isBusy}
          onClick={() => fileRef.current.click()}
        >
          <Upload size={16} /> Restore from a file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          style={{ display: "none" }}
          onChange={(e) => {
            const [file] = e.target.files;
            e.target.value = "";
            if (file) run(() => onRestore(file));
          }}
        />
      </div>
      <p className="small muted">
        Restoring only adds what is missing. It never changes or deletes what
        you have.
      </p>
    </section>
  );
}

/** For the companion app in watch-bridge/, which sends data straight from the watch. */
function DirectWatchLink({ onToast }) {
  const [tokens, setTokens] = useState([]);
  const [fresh, setFresh] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const address = getEdgeFunctionUrl("watch-telemetry-ingest");

  useEffect(() => {
    let isActive = true;
    listWatchTokens()
      .then((res) => isActive && setTokens(res.tokens || []))
      .catch((err) =>
        console.warn("Could not load watch tokens:", err.message),
      );
    return () => {
      isActive = false;
    };
  }, []);

  const run = async (action) => {
    setIsBusy(true);
    try {
      await action();
    } catch (err) {
      onToast(err.message, "error");
    } finally {
      setIsBusy(false);
    }
  };
  const copy = (text) =>
    run(async () => {
      await navigator.clipboard.writeText(text);
      onToast("Copied.", "success");
    });

  return (
    <details className="card">
      <summary className="row" style={{ gap: 8, cursor: "pointer" }}>
        <h2>Advanced: direct watch link</h2>
        <ChevronDown size={18} style={{ marginLeft: "auto" }} />
      </summary>
      <div className="card-stack" style={{ marginTop: 14 }}>
        <p>
          Only needed with the fitnessOS companion app on an Amazfit watch.
          Paste the address and a token into its settings in the Zepp app.
        </p>
        {[address, fresh].filter(Boolean).map((text) => (
          <div key={text} className="list-item">
            <code style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              {text}
            </code>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => copy(text)}
            >
              <Copy size={14} /> Copy
            </button>
          </div>
        ))}
        {fresh && <p>Copy the token now. It is not shown again.</p>}
        <button
          type="button"
          className="btn btn-secondary"
          style={{ alignSelf: "flex-start" }}
          disabled={isBusy}
          onClick={() =>
            run(async () => {
              const res = await createWatchToken("Watch");
              setFresh(res.token);
              setTokens((was) => [res.meta, ...was]);
            })
          }
        >
          <KeyRound size={16} /> New token
        </button>
        {tokens.map((t) => (
          <div key={t.id} className="list-item">
            <span>
              {t.label}, {t.token_prefix}…{" "}
              <span className="muted">
                {t.last_used_at
                  ? `last used ${shortDate(t.last_used_at)}`
                  : "never used"}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-icon-sm"
              aria-label={`Delete token ${t.token_prefix}`}
              disabled={isBusy}
              onClick={() =>
                run(async () => {
                  await revokeWatchToken(t.id);
                  setTokens((was) => was.filter((x) => x.id !== t.id));
                })
              }
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}

export function SettingsView({
  profile,
  userEmail,
  bodyScans,
  health,
  theme,
  canPrompt,
  lastBackupAt,
  onSaveWeight,
  onDeleteWeight,
  onOpenBodyScan,
  onNavigate,
  onUpdateProfile,
  onInstall,
  onWatchChange,
  onSynced,
  onToggleTheme,
  onCheckHealth,
  onExportJson,
  onRestoreBackup,
  onSignOut,
  onDeleteAccount,
  onToast,
  onSaveAvatar,
  onShowSetup,
}) {
  const [isCustomising, setIsCustomising] = useState(false);
  return (
    <div className="stack">
      <PageBanner
        place="camp"
        title="Settings"
        text="Your details, your watch and your data."
      />

      {isCustomising && (
        <AvatarSheet
          onSave={onSaveAvatar}
          onClose={() => setIsCustomising(false)}
        />
      )}

      <div className="two-up settings">
        <div className="stack">
          <WeightCard
            bodyScans={bodyScans}
            onSave={onSaveWeight}
            onDelete={onDeleteWeight}
            onFullScan={() => onOpenBodyScan("full_scan")}
            onSeeAll={() => onNavigate("progress", "body")}
          />

          <section className="card card-stack">
            <h2>Your watch</h2>
            <ConnectWatch
              onToast={onToast}
              onSynced={onSynced}
              onChange={onWatchChange}
            />
          </section>

          <section className="card card-stack">
            <h2>Reminders</h2>
            <ReminderCard onToast={onToast} />
          </section>

          <section className="card card-stack">
            <h2>App on this device</h2>
            <InstallApp canPrompt={canPrompt} onInstall={onInstall} />
            <button
              type="button"
              className="btn btn-secondary"
              style={{ alignSelf: "flex-start" }}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              Use {theme === "dark" ? "light" : "dark"} colours
            </button>
          </section>
        </div>

        <div className="stack">
          <section className="card card-stack">
            <h2>Your look</h2>
            <div className="avatar-preview">
              <Athlete place="stand" muscles={[]} />
            </div>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsCustomising(true)}
              >
                Change look
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onShowSetup}
              >
                Show the setup steps again
              </button>
            </div>
          </section>

          <AboutCard profile={profile} onSave={onUpdateProfile} />

          <BackupCard
            lastBackupAt={lastBackupAt}
            onExport={onExportJson}
            onRestore={onRestoreBackup}
          />

          <section className="card card-stack">
            <h2>Account</h2>
            <p style={{ overflowWrap: "anywhere" }}>
              Signed in as {userEmail}.{" "}
              {health?.ok ? "The connection works." : "There is no connection."}
            </p>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCheckHealth}
              >
                <RefreshCw size={16} /> Check connection
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={onSignOut}
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>
            <p className="small">
              <a href="/privacy.html" target="_blank" rel="noopener">
                What is stored and who can see it
              </a>
            </p>
            <DeleteAccount onBackup={onExportJson} onDelete={onDeleteAccount} />
          </section>

          <DirectWatchLink onToast={onToast} />
        </div>
      </div>
    </div>
  );
}
