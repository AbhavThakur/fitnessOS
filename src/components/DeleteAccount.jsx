import React, { useState } from "react";
import { Download, Trash2 } from "lucide-react";

export function DeleteAccount({ onBackup, onDelete }) {
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen)
    return (
      <button
        type="button"
        className="btn btn-ghost"
        style={{ alignSelf: "flex-start" }}
        onClick={() => setIsOpen(true)}
      >
        <Trash2 size={16} /> Delete my account
      </button>
    );

  const submit = async (e) => {
    e.preventDefault();
    setIsDeleting(true);
    setError("");
    try {
      await onDelete();
    } catch (err) {
      setError(err.message);
      setIsDeleting(false);
    }
  };

  return (
    <form className="stack-sm" onSubmit={submit}>
      <p>
        <strong>This removes your account and everything in it</strong>:
        workouts, activities, weights, goals and watch data. It cannot be
        undone.
      </p>
      <button type="button" className="btn btn-secondary" onClick={onBackup}>
        <Download size={16} /> Download a backup first
      </button>
      <div className="field">
        <label className="label" htmlFor="delete-word">
          Type DELETE to confirm
        </label>
        <input
          id="delete-word"
          className="input"
          autoComplete="off"
          autoCapitalize="characters"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
      {error && (
        <div className="banner error" role="alert">
          {error}
        </div>
      )}
      <div className="row-wrap">
        <button
          type="submit"
          className="btn btn-danger"
          disabled={typed.trim() !== "DELETE" || isDeleting}
        >
          <Trash2 size={16} />
          {isDeleting ? "Deleting…" : "Delete for good"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isDeleting}
          onClick={() => {
            setIsOpen(false);
            setTyped("");
            setError("");
          }}
        >
          Keep my account
        </button>
      </div>
    </form>
  );
}
