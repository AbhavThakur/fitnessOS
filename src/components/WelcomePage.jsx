import React from "react";
import { airFor } from "../lib/scene";
import { Backdrop } from "./Backdrop";

/** The camp behind sign-in, first setup and loading. */
export function WelcomePage({ children }) {
  return (
    <div className="auth-page" data-place="camp" data-air={airFor(new Date())}>
      <Backdrop place="camp" wide />
      {children}
    </div>
  );
}
