/** "ios", "android" or "computer". iPads call themselves a Mac, but have a touch screen. */
export function deviceKind(userAgent, touchPoints = 0) {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  return /macintosh/i.test(userAgent) && touchPoints > 1 ? "ios" : "computer";
}

export const thisDevice = () =>
  deviceKind(navigator.userAgent, navigator.maxTouchPoints);

export const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true;

/** What is still worth asking a user on this device. */
export function startSteps({ device, installed, canPrompt, watchConnected }) {
  return [
    !installed && (device !== "computer" || canPrompt) && "install",
    !watchConnected && "connect",
  ].filter(Boolean);
}
