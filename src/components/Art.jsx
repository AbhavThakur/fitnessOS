import React from "react";

/* 48 x 48 drawings. Lines use --on-sport, so they read on every sport colour in both themes. */
const LINE = "var(--on-sport)";
const SUN = "#ffc93c";
const RED = "#e2503a";
const INK = "#14213d";

const DRAWINGS = {
  gym: (
    <g transform="rotate(-32 24 24)">
      <rect x="13" y="21.5" width="22" height="5" fill={LINE} />
      <rect x="8" y="11" width="7" height="26" rx="2.5" fill={SUN} />
      <rect x="33" y="11" width="7" height="26" rx="2.5" fill={SUN} />
      <rect x="2" y="15" width="5.5" height="18" rx="2.5" fill={RED} />
      <rect x="40.5" y="15" width="5.5" height="18" rx="2.5" fill={RED} />
    </g>
  ),
  badminton: (
    <>
      <g transform="rotate(38 24 24)">
        <path d="M24 26V46" stroke={LINE} strokeWidth="3" />
        <path
          d="M24 37V47"
          stroke={SUN}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M18 6V23M22 4V26M26 4V26M30 6V23M15 10H33M14 15H34M15 20H33"
          stroke={LINE}
          strokeWidth="1.1"
          opacity="0.75"
        />
        <ellipse
          cx="24"
          cy="15"
          rx="10"
          ry="12"
          fill="none"
          stroke={LINE}
          strokeWidth="3"
        />
      </g>
      <g transform="translate(12 12) rotate(-32)">
        <path d="M-6.5 -8H6.5L3.4 4H-3.4Z" fill={LINE} />
        <path d="M-3.6 4a3.6 3.6 0 0 0 7.2 0Z" fill={RED} />
      </g>
    </>
  ),
  trekking: (
    <>
      <path d="M13 6H27V21Q29 26 37 27Q43 28 43 36H11Q9 20 13 6Z" fill={SUN} />
      <path d="M13 6H27V11H12.3Z" fill={RED} />
      <path
        d="M20 17H27M20 22H28M24 27L31 24"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M9 36H44V40H40V43H35V40H31V43H26V40H22V43H17V40H13V43H9Z"
        fill={LINE}
      />
    </>
  ),
  running: (
    <>
      <path
        d="M8 18L14 15Q18 23 26 18L29 14Q33 25 42 28Q46 30 45 35H9Q5 27 8 18Z"
        fill={SUN}
      />
      <path
        d="M21 24L30 32M26 21L35 30"
        stroke={RED}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M8 35H46Q46 40 41 40H12Q8 40 8 35Z" fill={LINE} />
      <path
        d="M1 22H5M0 29H4M2 36H5"
        stroke={LINE}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  walking: (
    <>
      <g fill={SUN} transform="rotate(-8 15 28)">
        <path d="M15 14Q22 14 21 23Q20 30 15 30Q10 30 9 23Q8 14 15 14Z" />
        <path d="M11 33H19.5Q20 42 15 42Q10.500 42 11 33Z" />
      </g>
      <g fill={LINE} transform="rotate(8 33 18)">
        <path d="M33 4Q40 4 39 13Q38 20 33 20Q28 20 27 13Q26 4 33 4Z" />
        <path d="M29 23H37.500Q38 32 33 32Q28.500 32 29 23Z" />
      </g>
    </>
  ),
  cycling: (
    <>
      <circle
        cx="11"
        cy="32"
        r="8.500"
        fill="none"
        stroke={LINE}
        strokeWidth="3"
      />
      <circle
        cx="37"
        cy="32"
        r="8.500"
        fill="none"
        stroke={LINE}
        strokeWidth="3"
      />
      <path
        d="M11 32L18 18H32L23 32ZM18 18L23 32M37 32L30 11"
        fill="none"
        stroke={SUN}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M14 15H22M30 11H36"
        stroke={RED}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </>
  ),
  swimming: (
    <>
      <circle cx="34" cy="17" r="6" fill={SUN} />
      <path
        d="M6 24L19 13L27 25"
        fill="none"
        stroke={SUN}
        strokeWidth="5.500"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 31Q8.250 25 13.500 31T24 31T34.500 31T45 31M3 40Q8.250 34 13.500 40T24 40T34.500 40T45 40"
        fill="none"
        stroke={LINE}
        strokeWidth="3.500"
        strokeLinecap="round"
      />
    </>
  ),
  yoga: (
    <>
      <circle cx="24" cy="10" r="6" fill={LINE} />
      <path d="M18 19H30L31 33H17Z" fill={SUN} />
      <path
        d="M18 20L8 32M30 20L40 32"
        stroke={LINE}
        strokeWidth="4.200"
        strokeLinecap="round"
      />
      <path
        d="M20 34L9 38L27 42M28 34L39 38L21 42"
        fill="none"
        stroke={LINE}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  other: <path d="M28 3L9 27H21L18 45L39 19H26Z" fill={LINE} />,
  protein: (
    <>
      <path
        d="M7 24Q5 10 21 8Q38 5 42 18Q45 31 32 34Q27 35 24 39Q17 44 11 38Q8 33 7 24Z"
        fill="#f6cdb4"
      />
      <path
        d="M11 24Q10 14 22 12Q35 10 38 19Q40 28 30 30Q24 31 21 35Q17 39 14 35Q12 31 11 24Z"
        fill="#cf3f30"
      />
      <path
        d="M24 17Q31 16 32 21M17 22Q22 21 24 25"
        fill="none"
        stroke="#f6cdb4"
        strokeWidth="2.200"
        strokeLinecap="round"
      />
      <circle cx="16.500" cy="30" r="3" fill="#fff3e6" />
    </>
  ),
  water: (
    <>
      <path d="M10 6H38L34 43H14Z" fill="#cfe6f8" />
      <path d="M11.600 19Q18 15 24 19T36.500 18L34 43H14Z" fill="#2f86d6" />
      <path
        d="M29 24L27.500 37"
        stroke="#9bcbf2"
        strokeWidth="2.600"
        strokeLinecap="round"
      />
    </>
  ),
  sleep: (
    <>
      <path
        d="M31 6A18.500 18.500 0 1 0 43 31A15.500 15.500 0 0 1 31 6Z"
        fill="#f2b01e"
      />
      <path
        d="M38 8L39.600 12.400L44 14L39.600 15.600L38 20L36.400 15.600L32 14L36.400 12.400Z"
        fill="#5b7fd6"
      />
    </>
  ),
  flame: (
    <>
      <path
        d="M25 3Q40 15 39 30Q38 45 24 45Q10 45 9 31Q9 22 16 15Q17 23 21 24Q19 12 25 3Z"
        fill={SUN}
      />
      <path
        d="M25 23Q33 31 31 37Q29 42 24 42Q18 42 17 36Q17 30 21 27Q22 31 24 31Q23 27 25 23Z"
        fill={RED}
      />
    </>
  ),
  muscle: (
    <>
      <path
        d="M5 42V31Q13 19 24 21Q30 22 31 26L29 13H39Q46 26 44 36Q42 42 34 42Z"
        fill={SUN}
      />
      <rect x="27" y="3" width="14" height="12" rx="4.5" fill={SUN} />
      <path
        d="M39.5 7H34M39.5 11H34M26 27Q31 26 33 31"
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect x="2" y="28" width="7" height="16" rx="2" fill={RED} />
    </>
  ),
  tape: (
    <>
      <path d="M20 41H46V29H34V32H20Z" fill={LINE} />
      <circle cx="20" cy="24" r="17" fill={SUN} />
      <circle cx="20" cy="24" r="6" fill={RED} />
      <path d="M29 41V36M35 41V34M41 41V36" stroke={RED} strokeWidth="2.4" />
    </>
  ),
  scale: (
    <>
      <rect x="5" y="7" width="38" height="36" rx="8" fill={LINE} />
      <path d="M12 22A12 12 0 0 1 36 22L30 26H18Z" fill={SUN} />
      <path
        d="M24 24L29 15"
        stroke={RED}
        strokeWidth="2.800"
        strokeLinecap="round"
      />
    </>
  ),
  scan: (
    <>
      <path
        d="M4 14V6H12M36 6H44V14M44 34V42H36M12 42H4V34"
        fill="none"
        stroke={LINE}
        strokeWidth="3.500"
        strokeLinecap="round"
      />
      <circle cx="24" cy="12" r="4.500" fill={SUN} />
      <path d="M16 19H32L30 27L28 27V41H25V31H23V41H20V27H18Z" fill={SUN} />
      <path d="M2 24H46" stroke={RED} strokeWidth="2.600" />
    </>
  ),
};

/** Sized by the font size around it. */
export function Art({ name }) {
  return (
    <svg className="art" viewBox="0 0 48 48" aria-hidden="true">
      {DRAWINGS[name] || DRAWINGS.other}
    </svg>
  );
}

/** The same drawing on its own painted disc, for white chips and lists. */
export function ArtDot({ name, color }) {
  return (
    <span className="art-dot" style={{ "--sport": color }}>
      <Art name={name} />
    </span>
  );
}
