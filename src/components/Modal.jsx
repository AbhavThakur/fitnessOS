import React, { useEffect, useRef } from "react";

const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), select, textarea, a[href], [tabindex="0"]';

/** Pass `keepOnBackdrop` for forms, so a stray tap outside does not lose what was typed. */
export function Modal({
  label,
  onClose,
  keepOnBackdrop = false,
  className = "stack",
  style,
  children,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const close = () => closeRef.current();
    panelRef.current.focus({ preventScroll: true });
    document.documentElement.classList.add("modal-open");

    const onKeyDown = (e) => {
      // Only the dialog on top answers the keyboard
      const open = document.querySelectorAll(".modal-panel");
      if (open[open.length - 1] !== panelRef.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      const edge = e.shiftKey ? items[0] : items.at(-1);
      const active = document.activeElement;
      if (active === edge || !panelRef.current.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    // Android's back button would otherwise leave the app
    const watcher = "CloseWatcher" in window ? new window.CloseWatcher() : null;
    if (watcher) watcher.onclose = close;

    return () => {
      watcher?.destroy();
      document.removeEventListener("keydown", onKeyDown);
      if (!document.querySelector(".modal-panel"))
        document.documentElement.classList.remove("modal-open");
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onClick={keepOnBackdrop ? undefined : onClose}
    >
      <div
        ref={panelRef}
        className={`modal-panel ${className}`}
        style={style}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
