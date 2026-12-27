import React from "react";

/* Drawn on 1200 x 420 with the horizon on the bottom edge. The left sky stays empty for the score. */

function Pine({ x, h, tone }) {
  const w = h * 0.42;
  return (
    <g transform={`translate(${x} 420)`} fill={`var(--${tone})`}>
      <path
        d={`M0 ${-h} L${w * 0.32} ${-h * 0.62} L${w * 0.18} ${-h * 0.62} L${w * 0.44} ${-h * 0.32} L${w * 0.26} ${-h * 0.32} L${w * 0.56} 0 L${-w * 0.56} 0 L${-w * 0.26} ${-h * 0.32} L${-w * 0.44} ${-h * 0.32} L${-w * 0.18} ${-h * 0.62} L${-w * 0.32} ${-h * 0.62}Z`}
      />
    </g>
  );
}

const PINES = [
  [16, 92],
  [62, 122],
  [110, 84],
  [158, 104],
  [206, 70],
  [556, 74],
  [604, 98],
  [656, 70],
  [704, 82],
  [768, 116],
  [836, 150],
  [908, 122],
  [972, 184],
  [1044, 140],
  [1112, 206],
  [1176, 150],
];

function Camp() {
  return (
    <>
      <path
        d="M0 420V334L120 302L260 326L420 272L560 306L700 200L800 254L930 116L1050 216L1130 166L1200 214V420Z"
        fill="var(--far)"
      />
      <path
        d="M930 116L1050 216L1084 196L1130 420H890L960 236Z M700 200L800 254L830 420H690L722 292Z"
        fill="var(--far-shade)"
      />
      <path
        d="M0 420V356L150 334L330 360L520 324L700 346L900 292L1080 326L1200 296V420Z"
        fill="var(--mid)"
      />
      {PINES.map(([x, h]) => (
        <Pine key={x} x={x} h={h} tone="near" />
      ))}
      <path d="M306 420L380 316L456 420Z" fill="#e8a33a" />
      <path d="M380 316L456 420H498L406 322Z" fill="#b9741d" />
      <path d="M362 420L380 344L400 420Z" fill="#4a2a12" />
    </>
  );
}

function Trail({ wide }) {
  return (
    <>
      <path
        d="M0 420V340L130 298L290 332L450 280L600 320L760 190L840 240L980 48L1090 170L1200 120V420Z"
        fill="var(--far)"
      />
      <path
        d="M980 48L1090 170L1200 120V420H1000L1060 290L980 190L1004 110Z M760 190L840 240L812 420H740L782 300Z"
        fill="var(--far-shade)"
      />
      <path
        d="M980 48L906 150L946 134L974 164L1004 124L1034 156L1062 139Z"
        fill="var(--snow)"
      />
      <path
        d="M0 420V364L170 338L340 366L560 326L780 354L980 288L1200 344V420Z"
        fill="var(--mid)"
      />
      <path
        d="M0 420V386L220 360L460 398L760 372L1000 396L1200 366V420Z"
        fill="var(--near)"
      />
      <path
        d={
          wide
            ? ""
            : "M640 96q12 -12 22 0q10 -12 22 0M700 128q9 -9 17 0q8 -9 17 0"
        }
        stroke="var(--air-ink)"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </>
  );
}

function Court({ wide, mirrored }) {
  return (
    <>
      <path
        d="M0 420V322Q80 292 160 318Q240 284 330 316Q420 286 500 316Q600 268 700 304Q800 244 890 300Q980 256 1070 298Q1140 270 1200 300V420Z"
        fill="var(--mid)"
      />
      <path
        d="M0 420V356Q110 318 210 352Q330 312 450 356Q580 322 700 354Q830 314 950 354Q1080 322 1200 352V420Z"
        fill="var(--near)"
      />
      {(mirrored ? [] : wide ? [1130] : [626, 1130]).map((x) => (
        <g key={x}>
          <rect x={x - 4} y="112" width="8" height="308" fill="#2a3448" />
          <rect
            x={x - 46}
            y="84"
            width="92"
            height="34"
            rx="5"
            fill="#2a3448"
          />
          {[-31, 0, 31].map((d) => (
            <circle key={d} cx={x + d} cy="101" r="11" fill="var(--lamp)" />
          ))}
        </g>
      ))}
      <rect x="0" y="322" width="1200" height="82" fill="url(#net)" />
      <rect x="0" y="314" width="1200" height="10" fill="#fff" />
      <defs>
        <pattern id="net" width="13" height="13" patternUnits="userSpaceOnUse">
          <path
            d="M0 0H13M0 0V13"
            stroke="#fff"
            strokeOpacity="0.5"
            strokeWidth="1.4"
          />
        </pattern>
      </defs>
    </>
  );
}

function Gym({ wide }) {
  return (
    <>
      <path
        d="M0 0H1200V420H0Z M36 30V304H672V30Z M708 30V304H1164V30Z"
        fillRule="evenodd"
        fill="var(--wall)"
      />
      <path
        d="M36 304V284L170 262L330 286L500 254L672 278V304Z M708 304V226L800 190L960 236L1080 200L1164 228V304Z"
        fill="var(--far)"
      />
      <path
        d="M860 30V304M1012 30V304M708 160H1164"
        stroke="var(--wall)"
        strokeWidth="7"
      />
      <rect x="0" y="376" width="1200" height="44" fill="var(--wall-shade)" />
      <g fill="none" stroke="#1b2333" strokeWidth="13">
        <path d={wide ? "" : "M690 420V84H974V420"} />
      </g>
      {!wide && (
        <rect x="684" y="76" width="296" height="16" rx="4" fill="#d9372c" />
      )}
      <g fill="#1b2333">
        <rect x="60" y="330" width="250" height="10" />
        <rect x="60" y="384" width="250" height="10" />
        <rect x="70" y="330" width="10" height="90" />
        <rect x="290" y="330" width="10" height="90" />
        {[84, 138, 192, 246].map((x) => (
          <g key={x}>
            <rect x={x} y="306" width="13" height="26" rx="4" />
            <rect x={x + 28} y="306" width="13" height="26" rx="4" />
            <rect x={x + 10} y="315" width="22" height="7" />
          </g>
        ))}
      </g>
      {[
        ["#2459b8", 1034, 42],
        ["#f0b323", 1106, 36],
        ["#2f8f55", 1166, 28],
      ].map(([fill, x, r]) => (
        <g key={x}>
          <circle cx={x} cy={420 - r} r={r} fill={fill} />
          <circle cx={x} cy={420 - r} r={r * 0.36} fill="#1b2333" />
        </g>
      ))}
    </>
  );
}

const PLACES = { camp: Camp, trail: Trail, court: Court, gym: Gym };

/** `wide` mirrors the land to the left and drops what would sit behind the page's top bar. */
export function Backdrop({ place, wide }) {
  const Place = PLACES[place];
  return (
    <svg
      className="scene-back"
      viewBox={wide ? "-1000 0 2200 420" : "0 0 1200 420"}
      preserveAspectRatio={`${wide ? "xMaxYMax" : "xMidYMax"} slice`}
      aria-hidden="true"
    >
      {wide && (
        <g transform="scale(-1 1)">
          <Place wide mirrored />
        </g>
      )}
      <Place wide={wide} />
    </svg>
  );
}

/** Marks on the floor, below the horizon. */
export function Ground({ place }) {
  if (place === "camp")
    return (
      <svg className="scene-fire" viewBox="0 0 120 120" aria-hidden="true">
        <ellipse
          cx="60"
          cy="104"
          rx="56"
          ry="11"
          fill="#ffb347"
          opacity="0.28"
        />
        <path
          d="M22 96L98 108M98 96L22 108"
          stroke="#5a3418"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          className="flame"
          d="M60 14Q90 50 84 76Q80 98 60 98Q40 98 36 76Q34 62 46 52Q48 64 55 66Q50 40 60 14Z"
          fill="#ff7d3b"
        />
        <path
          className="flame inner"
          d="M61 52Q76 72 72 84Q69 96 60 96Q50 96 49 84Q50 70 61 52Z"
          fill="#ffd25e"
        />
      </svg>
    );
  if (place === "court")
    return (
      <svg
        className="scene-lines"
        viewBox="0 0 1200 240"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M250 0L-140 240M950 0L1340 240M330 0L20 240M870 0L1180 240M600 60V240M188 60H1012"
          stroke="#fff"
          strokeOpacity="0.5"
          strokeWidth="6"
          fill="none"
        />
      </svg>
    );
  if (place === "gym")
    return (
      <svg
        className="scene-lines"
        viewBox="0 0 1200 240"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 40H1200M0 118H1200M300 0L60 240M600 0V240M900 0L1140 240"
          stroke="#fff"
          strokeOpacity="0.09"
          strokeWidth="4"
          fill="none"
        />
      </svg>
    );
  return (
    <svg
      className="scene-lines"
      viewBox="0 0 1200 240"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M690 0Q640 60 760 110Q880 160 700 240H1080Q1120 150 930 100Q780 56 730 0Z"
        fill="#fff"
        opacity="0.12"
      />
    </svg>
  );
}
