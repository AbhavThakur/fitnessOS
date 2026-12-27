import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
} from "lucide-react";

const greeting = (hour) =>
  hour < 5
    ? "Good night"
    : hour < 12
      ? "Good morning"
      : hour < 18
        ? "Good afternoon"
        : "Good evening";

/** `viewDate` null hides the date switcher. */
export function TopBar({
  name,
  viewDate,
  isToday,
  onMoveDay,
  onToday,
  weekStreak,
  theme,
  onToggleTheme,
  syncLabel,
  syncing,
  onSync,
  onQuickLog,
  onSettings,
}) {
  const now = new Date();
  return (
    <header className="topbar">
      <div className="topbar-title">
        <div className="topbar-greeting">
          {greeting(now.getHours())}, {name}
        </div>
        <div className="small muted">
          {now.toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      {viewDate && (
        <div className="date-switch" role="group" aria-label="Day shown">
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Previous day"
            onClick={() => onMoveDay(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="date-switch-label"
            disabled={isToday}
            title={isToday ? undefined : "Back to today"}
            onClick={onToday}
          >
            {isToday
              ? "Today"
              : viewDate.toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Next day"
            disabled={isToday}
            onClick={() => onMoveDay(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {weekStreak > 0 && (
        <span className="badge badge-accent desktop-only">
          <Flame size={13} /> {weekStreak} {weekStreak === 1 ? "week" : "weeks"}{" "}
          on target
        </span>
      )}

      <button
        type="button"
        className="btn btn-ghost btn-icon-sm mobile-only"
        aria-label={`${syncLabel}. Get the latest watch data`}
        disabled={syncing}
        onClick={onSync}
      >
        <RefreshCw size={17} className={syncing ? "spin" : ""} />
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-icon-sm desktop-only"
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        onClick={onToggleTheme}
      >
        {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-icon-sm mobile-only"
        aria-label="Settings"
        onClick={onSettings}
      >
        <Settings size={18} />
      </button>
      <button
        type="button"
        className="btn btn-primary desktop-only"
        onClick={onQuickLog}
      >
        <Plus size={17} /> Quick log
      </button>
    </header>
  );
}
