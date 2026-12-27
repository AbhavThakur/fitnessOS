import { airFor } from "./scene.js";

const KEY = "fitnessos_theme_choice";
const CANVAS = { dark: "#0d1a3a", light: "#64b9ea" };

const clockTheme = () =>
  ["morning", "day"].includes(airFor(new Date())) ? "light" : "dark";

export function loadTheme() {
  return localStorage.getItem(KEY) || clockTheme();
}

/** Picking what the clock would show anyway hands control back to the clock. */
export function saveTheme(theme) {
  if (theme === clockTheme()) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, theme);
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", CANVAS[theme]);
}
