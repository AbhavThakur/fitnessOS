import React from "react";

const RELOAD_KEY = "fitnessos_reloaded_at";
const OLD_VERSION =
  /dynamically imported module|importing a module script|MIME type/i;

export class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error(error);
    // After a new release the old page asks for files that no longer exist
    if (!navigator.onLine || !OLD_VERSION.test(error?.message || "")) return;
    const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
    if (Date.now() - last < 60000) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    window.location.reload();
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="empty-state" role="alert" style={{ margin: 16 }}>
        <h3>Something went wrong on this screen</h3>
        <p className="small muted">
          Your saved data is safe, and so is a workout in progress.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
