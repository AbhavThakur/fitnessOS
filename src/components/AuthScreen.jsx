import React, { useState } from "react";
import { Zap, AlertTriangle, ArrowRight } from "lucide-react";
import {
  getSupabase,
  getSupabaseConfig,
  saveSupabaseConfig,
} from "../lib/supabase";
import { WelcomePage } from "./WelcomePage";

export function AuthScreen({ health, onConfigured, onSignedIn }) {
  const cfg = getSupabaseConfig();
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Fallback setup form only shown when env vars are missing (e.g. fresh local clone)
  const [sbUrl, setSbUrl] = useState(cfg.url || "");
  const [sbKey, setSbKey] = useState(cfg.anonKey || "");

  const handleSaveConfig = (e) => {
    e.preventDefault();
    setError("");
    if (!sbUrl.trim().startsWith("http") || sbKey.trim().length < 20) {
      setError("Enter a valid Supabase project URL and anon public key.");
      return;
    }
    saveSupabaseConfig(sbUrl, sbKey);
    onConfigured?.();
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const supabase = getSupabase();
    if (!supabase) {
      setError("Supabase is not configured yet.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || undefined },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data?.session?.user) {
          onSignedIn?.(data.session);
        } else {
          setNotice(
            "Account created! Check your email to confirm, then sign in here.",
          );
          setMode("signin");
        }
      } else {
        const { data, error: signInErr } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
        if (signInErr) throw signInErr;
        if (data?.session) {
          onSignedIn?.(data.session);
        }
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Type your email first, then tap “Forgot password?”.");
      return;
    }
    setBusy(true);
    const { error: resetErr } = await getSupabase().auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/?reset=1` },
    );
    setBusy(false);
    if (resetErr) setError(resetErr.message);
    else
      setNotice(
        "If an account uses this email, a link to choose a new password is on its way.",
      );
  };

  const needsConfig = !cfg.url || !cfg.anonKey;

  return (
    <WelcomePage>
      <div className="auth-card stack">
        <div className="row" style={{ gap: 12 }}>
          <div className="brand-mark" style={{ width: 42, height: 42 }}>
            <Zap size={20} fill="currentColor" />
          </div>
          <div>
            <h1 style={{ fontSize: "1.45rem" }}>fitnessOS</h1>
            <div className="small muted">Your workouts, sleep and recovery</div>
          </div>
        </div>

        {health && !health.ok && health.reason === "schema_missing" && (
          <div className="banner warn">
            <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
              <AlertTriangle
                size={16}
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <span>
                V2 tables are missing in Supabase. Run{" "}
                <code className="mono">
                  src/data/migrations/001_clean_v2_schema.sql
                </code>{" "}
                in the SQL Editor, then refresh.
              </span>
            </div>
          </div>
        )}

        {health && !health.ok && health.reason === "network_error" && (
          <div className="banner error">
            <span>Cannot reach Supabase right now: {health.message}</span>
          </div>
        )}

        {needsConfig ? (
          <form onSubmit={handleSaveConfig} className="stack-sm">
            <p className="small secondary">
              Connect your Supabase project to keep your workouts, treks, body
              scans, and goals private with Row Level Security.
            </p>
            <div className="field">
              <label className="label" htmlFor="sb-url">
                Supabase Project URL
              </label>
              <input
                id="sb-url"
                className="input mono"
                type="url"
                placeholder="https://xxxx.supabase.co"
                value={sbUrl}
                onChange={(e) => setSbUrl(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="sb-key">
                Supabase Anon / Publishable Key
              </label>
              <input
                id="sb-key"
                className="input mono"
                type="password"
                autoComplete="new-password"
                placeholder="sb_publishable_... or eyJhbGciOi..."
                value={sbKey}
                onChange={(e) => setSbKey(e.target.value)}
                required
              />
              <span className="tiny muted">
                Found in Supabase Dashboard → Project Settings → API.
              </span>
            </div>
            {error && <div className="banner error">{error}</div>}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ marginTop: 6 }}
            >
              Save &amp; Connect <ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <>
            <div className="segmented" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                className={mode === "signin" ? "active" : ""}
                onClick={() => {
                  setMode("signin");
                  setError("");
                  setNotice("");
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "active" : ""}
                onClick={() => {
                  setMode("signup");
                  setError("");
                  setNotice("");
                }}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuth} className="stack-sm">
              {mode === "signup" && (
                <div className="field">
                  <label className="label" htmlFor="auth-name">
                    Display Name
                  </label>
                  <input
                    id="auth-name"
                    className="input"
                    type="text"
                    placeholder="Your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              )}

              <div className="field">
                <label className="label" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="field">
                <label className="label" htmlFor="auth-pw">
                  Password
                </label>
                <input
                  id="auth-pw"
                  className="input"
                  type="password"
                  placeholder={
                    mode === "signup"
                      ? "At least 6 characters"
                      : "Your password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  minLength={6}
                  required
                />
              </div>

              {error && <div className="banner error">{error}</div>}
              {notice && <div className="banner success">{notice}</div>}

              {mode === "signin" && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ alignSelf: "flex-start" }}
                  disabled={busy}
                  onClick={sendReset}
                >
                  Forgot password?
                </button>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy}
                style={{ marginTop: 6 }}
              >
                {busy
                  ? "Please wait…"
                  : mode === "signup"
                    ? "Create Private Account"
                    : "Sign In"}
              </button>
            </form>

            <p className="tiny muted" style={{ textAlign: "center" }}>
              Your data is kept apart from everyone else&apos;s. After your
              first sign-in, a short setup creates your workouts and goals.{" "}
              <a href="/privacy.html" target="_blank" rel="noopener">
                Privacy
              </a>
            </p>
          </>
        )}
      </div>
    </WelcomePage>
  );
}
