/** True when the person came back through the "forgot password" email. */
export const isPasswordReturn = ({ hash = "", search = "" }) =>
  /[#&]type=recovery(&|$)/.test(hash) ||
  new URLSearchParams(search).get("reset") === "1";
