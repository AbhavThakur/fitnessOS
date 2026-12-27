/** The answer in the address after Google sends someone back, or null. */
export function readGoogleReturn(search) {
  const params = new URLSearchParams(search);
  const state = params.get("state") || "";
  if (!state.startsWith("fitbit-")) return null;
  return { state, code: params.get("code"), error: params.get("error") };
}

let pending = null;

/** Keeps the answer, cleans the address and opens Settings, where it is used. */
export function catchGoogleReturn() {
  pending = readGoogleReturn(window.location.search);
  if (pending)
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}#/settings`,
    );
  return Boolean(pending);
}

/** Each answer works only once. */
export function takeGoogleReturn() {
  const answer = pending;
  pending = null;
  return answer;
}
