import React, { useState } from "react";
import { getSupabase } from "../lib/supabase";
import { Modal } from "./Modal";

export function NewPasswordSheet({ onToast, onClose }) {
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (e) => {
    e.preventDefault();
    setIsBusy(true);
    setError("");
    const { error: failed } = await getSupabase().auth.updateUser({ password });
    if (failed) {
      setError(failed.message);
      setIsBusy(false);
      return;
    }
    onToast("Your new password is saved.", "success");
    onClose();
  };

  return (
    <Modal label="Choose a new password" onClose={onClose} keepOnBackdrop>
      <h2>Choose a new password</h2>
      <form className="card-stack" onSubmit={save}>
        <div className="field">
          <label className="label" htmlFor="new-pw">
            New password
          </label>
          <input
            id="new-pw"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p className="banner error" role="alert">
            {error}
          </p>
        )}
        <div className="row-wrap">
          <button type="submit" className="btn btn-primary" disabled={isBusy}>
            {isBusy ? "Saving…" : "Save password"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Not now
          </button>
        </div>
      </form>
    </Modal>
  );
}
