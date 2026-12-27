const KEY = "fitnessos_theme";
const CANVAS = { dark: "#090b10", light: "#f4f6f9" };

export function loadTheme() {
  return localStorage.getItem(KEY) === "light" ? "light" : "dark";
}

export function applyTheme(theme) {
  localStorage.setItem(KEY, theme);
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", CANVAS[theme]);
}
