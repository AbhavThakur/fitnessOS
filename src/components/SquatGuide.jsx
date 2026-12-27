import React from "react";

/** Where to put the phone: at hip height, looking at your side. */
export function SquatGuide() {
  return (
    <svg className="squat-guide" viewBox="0 0 420 250" aria-hidden="true">
      <rect y="214" width="420" height="36" fill="#0f4f3c" />
      <path d="M96 126L262 62V206Z" fill="#ffc93c" opacity="0.22" />
      <rect x="66" y="150" width="58" height="64" rx="5" fill="#b9741d" />
      <rect x="66" y="150" width="58" height="12" rx="5" fill="#e8a33a" />
      <g transform="rotate(-8 92 126)">
        <rect x="80" y="100" width="25" height="50" rx="5" fill="#14213d" />
        <rect x="83" y="105" width="19" height="40" rx="2" fill="#82c6ff" />
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M300 208L322 162" stroke="#935a37" strokeWidth="19" />
        <path d="M322 162L262 152" stroke="#1c2b4a" strokeWidth="31" />
        <path d="M264 144L296 84" stroke="#f4f6f8" strokeWidth="38" />
        <path d="M296 92L352 96" stroke="#b87a50" strokeWidth="14" />
        <path d="M302 76L308 64" stroke="#935a37" strokeWidth="17" />
        <path d="M296 209H322" stroke="#fff" strokeWidth="13" />
      </g>
      <circle cx="313" cy="46" r="19" fill="#b87a50" />
      <path
        d="M294 48Q288 24 311 22Q332 22 332 40Q320 34 308 38Q302 42 302 54Z"
        fill="#1d1613"
      />
      <path
        d="M298 90L264 150L322 162L300 206"
        fill="none"
        stroke="#ffc93c"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {[
        [298, 90],
        [264, 150],
        [322, 162],
        [300, 206],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="6" fill="#fff" />
      ))}
    </svg>
  );
}
