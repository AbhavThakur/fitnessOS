import React from "react";
import { X, AlertCircle, CheckCircle2, Info } from "lucide-react";
import { Modal } from "./Modal";

export function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type || "info"}`}>
          <div className="row" style={{ gap: 8, minWidth: 0 }}>
            {t.type === "success" && (
              <CheckCircle2 size={16} color="var(--accent)" />
            )}
            {t.type === "error" && (
              <AlertCircle size={16} color="var(--danger)" />
            )}
            {(!t.type || t.type === "info") && (
              <Info size={16} color="var(--sky)" />
            )}
            <span style={{ lineHeight: 1.35 }}>{t.message}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Delete",
  danger = true,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  return (
    <Modal
      label={title}
      onClose={onCancel}
      className=""
      style={{ maxWidth: 400 }}
    >
      <h3>{title}</h3>
      <p className="secondary small" style={{ marginTop: 8, marginBottom: 20 }}>
        {message}
      </p>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
