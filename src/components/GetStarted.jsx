import React, { useState } from "react";
import { X } from "lucide-react";
import { ConnectWatch } from "./ConnectWatch";
import { InstallApp } from "./InstallApp";
import { Modal } from "./Modal";

const NOT_CONNECTED = { connected: false };
const TITLES = {
  install: "Put fitnessOS on your home screen",
  connect: "Connect your watch",
};

/** Shown once per person and device. `steps` holds "install" and/or "connect". */
export function GetStarted({
  steps,
  canPrompt,
  onInstall,
  onToast,
  onSynced,
  onWatchChange,
  onClose,
}) {
  const [index, setIndex] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  const next = () => (isLast ? onClose() : setIndex(index + 1));

  return (
    <Modal label="Get started" onClose={onClose} keepOnBackdrop>
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <div>
          <h2>{TITLES[step]}</h2>
          {steps.length > 1 && (
            <div className="small muted">
              Step {index + 1} of {steps.length}
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {step === "install" ? (
        <InstallApp
          canPrompt={canPrompt}
          onInstall={async () => {
            if (await onInstall()) next();
          }}
        />
      ) : (
        <ConnectWatch
          initial={NOT_CONNECTED}
          onToast={onToast}
          onSynced={onSynced}
          onChange={(value) => {
            setIsConnected(value);
            onWatchChange(value);
          }}
        />
      )}

      <div className="row-between">
        <span className="small muted">You find this again in Settings.</span>
        <button type="button" className="btn btn-secondary" onClick={next}>
          {step === "connect" && isConnected
            ? "Done"
            : isLast
              ? "Not now"
              : "Next"}
        </button>
      </div>
    </Modal>
  );
}
