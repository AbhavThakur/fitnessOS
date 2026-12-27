import React from "react";
import { Download } from "lucide-react";
import { isInstalled, thisDevice } from "../lib/install";

const STEPS = {
  ios: [
    "Tap the Share button in your browser.",
    "Tap “Add to Home Screen”, then “Add”.",
    "Open fitnessOS from your home screen. You may need to sign in once more.",
  ],
  android: [
    "Open the browser menu (the three dots).",
    "Tap “Install app” or “Add to Home screen”.",
    "Open fitnessOS from your home screen.",
  ],
  computer: [
    "Open this page in Chrome or Edge.",
    "Choose “Install fitnessOS” in the address bar or the browser menu.",
  ],
};

/** One button where the browser allows it, otherwise the steps for this device. */
export function InstallApp({ canPrompt, onInstall }) {
  if (isInstalled()) return <p>It is installed on this device.</p>;
  return (
    <>
      <p>
        It opens like any other app, in full screen, and also without a
        connection.
      </p>
      {canPrompt ? (
        <button type="button" className="btn btn-primary" onClick={onInstall}>
          <Download size={17} /> Install fitnessOS
        </button>
      ) : (
        <ol className="how-to">
          {STEPS[thisDevice()].map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      )}
    </>
  );
}
