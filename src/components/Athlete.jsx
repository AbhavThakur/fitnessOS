import React from "react";
import { useFigure } from "../lib/avatar";
import { between, joints } from "../lib/figure";

const KIT = {
  shorts: "#1c2b4a",
  shortsShade: "#121d35",
  shoe: "#ffffff",
  sole: "#e2503a",
  worked: "var(--worked, #ff7d3b)",
};

/** A tapered limb: two circles joined by their outer tangents. */
function Limb({ from, to, r1, r2, fill }) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const spread = Math.acos((r1 - r2) / length);
  const edge = (p, r, side) =>
    `${p[0] + r * Math.cos(angle + side * spread)},${p[1] + r * Math.sin(angle + side * spread)}`;
  return (
    <g fill={fill}>
      <circle cx={from[0]} cy={from[1]} r={r1} />
      <circle cx={to[0]} cy={to[1]} r={r2} />
      <polygon
        points={[
          edge(from, r1, 1),
          edge(to, r2, 1),
          edge(to, r2, -1),
          edge(from, r1, -1),
        ].join(" ")}
      />
    </g>
  );
}

function Leg({ hip, knee, ankle, worked, facing, far }) {
  const look = useFigure();
  const skin = far ? look.skinShade : look.skin;
  // Longer shorts for a woman
  const hem = look.isWoman ? 0.82 : 0.56;
  const flat = Math.abs(ankle[0] - knee[0]) > 70;
  return (
    <g>
      <Limb
        from={hip}
        to={knee}
        r1={25}
        r2={16}
        fill={worked ? KIT.worked : skin}
      />
      <Limb from={knee} to={ankle} r1={15} r2={8} fill={skin} />
      <Limb
        from={between(knee, ankle, 0.16)}
        to={between(knee, ankle, 0.58)}
        r1={16}
        r2={10}
        fill={worked ? KIT.worked : skin}
      />
      <Limb
        from={hip}
        to={between(hip, knee, hem)}
        r1={28}
        r2={look.isWoman ? 19 : 24}
        fill={far ? KIT.shortsShade : KIT.shorts}
      />
      {!flat && (
        <g transform={`translate(${ankle[0]} ${ankle[1]}) scale(${facing} 1)`}>
          <Limb from={[0, -4]} to={[0, 4]} r1={9} r2={9} fill="#f4f6f8" />
          <path
            d="M-11 2 Q-13 16 -11 20 L27 20 Q29 10 14 5 L10 0 Q0 6 -11 2Z"
            fill={KIT.shoe}
          />
          <rect x="-13" y="18" width="42" height="6" rx="3" fill={KIT.sole} />
        </g>
      )}
    </g>
  );
}

function Arm({ shoulder, elbow, hand, armWorked, shoulderWorked, far }) {
  const look = useFigure();
  const skin = far ? look.skinShade : look.skin;
  const slim = look.isWoman ? 3 : 0;
  return (
    <g>
      <Limb
        from={shoulder}
        to={elbow}
        r1={17 - slim}
        r2={12 - slim / 2}
        fill={armWorked ? KIT.worked : skin}
      />
      <Limb
        from={elbow}
        to={hand}
        r1={13 - slim}
        r2={8 - slim / 3}
        fill={skin}
      />
      <circle cx={hand[0]} cy={hand[1]} r={10 - slim / 2} fill={skin} />
      <Limb
        from={shoulder}
        to={between(shoulder, elbow, look.isWoman ? 0.2 : 0.45)}
        r1={21 - slim * 1.5}
        r2={18 - slim}
        fill={shoulderWorked ? KIT.worked : far ? look.shirtShade : look.shirt}
      />
    </g>
  );
}

const TORSOS = {
  man: {
    body: "M-20 -132 Q-50 -130 -62 -108 Q-48 -62 -35 -34 Q-36 -10 -40 8 L40 8 Q36 -10 35 -34 Q48 -62 62 -108 Q50 -130 20 -132 Q0 -118 -20 -132Z",
    shade:
      "M22 -131 Q50 -130 62 -108 Q48 -62 35 -34 Q36 -10 40 8 L14 8 Q20 -40 26 -70 Q34 -104 22 -131Z",
  },
  woman: {
    body: "M-16 -130 Q-38 -128 -50 -110 Q-42 -90 -36 -76 Q-26 -56 -27 -44 Q-30 -22 -44 -2 L-42 10 L42 10 L44 -2 Q30 -22 27 -44 Q26 -56 36 -76 Q42 -90 50 -110 Q38 -128 16 -130 Q0 -110 -16 -130Z",
    shade:
      "M18 -129 Q38 -128 50 -110 Q42 -90 36 -76 Q26 -56 27 -44 Q30 -22 44 -2 L42 10 L14 10 Q16 -34 20 -62 Q28 -104 18 -129Z",
  },
};

function Torso({ hip, tilt, worked }) {
  const look = useFigure();
  const shape = TORSOS[look.isWoman ? "woman" : "man"];
  return (
    <g transform={`translate(${hip[0]} ${hip[1]}) rotate(${tilt})`}>
      <path d={shape.body} fill={look.shirt} />
      <path d={shape.shade} fill={look.shirtShade} />
      {look.isWoman && (
        <path
          d="M-36 -16 Q0 -8 36 -16 L44 -2 L42 10 L-42 10 L-44 -2Z"
          fill={KIT.shorts}
        />
      )}
      {worked.has("Back") && (
        <path
          d="M-46 -84 Q-42 -56 -34 -36 L-26 -44 Q-34 -66 -46 -84Z M46 -84 Q42 -56 34 -36 L26 -44 Q34 -66 46 -84Z"
          fill={KIT.worked}
        />
      )}
      {worked.has("Chest") && (
        <path
          d="M-3 -108 Q-34 -112 -44 -98 Q-38 -76 -14 -76 Q-4 -78 -3 -86Z M3 -108 Q34 -112 44 -98 Q38 -76 14 -76 Q4 -78 3 -86Z"
          fill={KIT.worked}
        />
      )}
      {worked.has("Core") && (
        <path
          d="M-15 -64 Q0 -72 15 -64 Q19 -36 13 -14 Q0 -4 -13 -14 Q-19 -36 -15 -64Z"
          fill={KIT.worked}
        />
      )}
    </g>
  );
}

/** The hair that hangs behind the body. */
function HairBack({ head, tilt }) {
  const { hair, hairStyle } = useFigure();
  return (
    <g
      transform={`translate(${head[0]} ${head[1]}) rotate(${tilt})`}
      fill={hair}
    >
      {hairStyle === "long" && (
        <path d="M-27 -16 Q-36 30 -34 64 Q-18 76 -8 56 L8 56 Q18 76 34 64 Q36 30 27 -16 Q20 -44 0 -44 Q-20 -44 -27 -16Z" />
      )}
      {hairStyle === "ponytail" && (
        <path d="M12 -32 Q46 -36 47 0 Q48 34 30 54 Q34 22 20 -4Z" />
      )}
      {hairStyle === "bun" && <circle cy="-43" r="15" />}
    </g>
  );
}

function Head({ head, neck, tilt }) {
  const look = useFigure();
  const slim = look.isWoman ? 2 : 0;
  return (
    <g>
      <Limb
        from={between(neck, head, 0.4)}
        to={neck}
        r1={12 - slim}
        r2={14 - slim}
        fill={look.skinShade}
      />
      <g transform={`translate(${head[0]} ${head[1]}) rotate(${tilt})`}>
        <path
          d={
            look.isWoman
              ? "M-21 -12 Q-22 -32 0 -33 Q22 -32 21 -12 Q21 8 12 20 Q6 29 0 29 Q-6 29 -12 20 Q-21 8 -21 -12Z"
              : "M-23 -12 Q-24 -32 0 -33 Q24 -32 23 -12 Q24 8 15 20 Q7 30 0 30 Q-7 30 -15 20 Q-24 8 -23 -12Z"
          }
          fill={look.skin}
        />
        <path
          d="M8 -32 Q22 -30 21 -12 Q21 8 12 20 Q6 29 0 29 Q11 12 11 -8Z"
          fill={look.skinShade}
          opacity="0.55"
        />
        {look.beard && (
          <path
            d="M-22 4 Q-20 20 -11 27 Q-5 33 0 33 Q5 33 11 27 Q20 20 22 4 Q15 16 7 15 Q0 12 -7 15 Q-15 16 -22 4Z"
            fill={look.hair}
          />
        )}
        <path
          d="M-25 -6 Q-31 -30 -14 -39 Q6 -49 22 -36 Q31 -24 25 -6 Q22 -20 12 -23 Q-6 -20 -17 -23 Q-23 -18 -25 -6Z"
          fill={look.hair}
        />
      </g>
    </g>
  );
}

function Plates({ x, side }) {
  const plates = [
    ["#d9372c", 17, 132],
    ["#2459b8", 15, 132],
    ["#f0b323", 12, 104],
  ];
  let at = x;
  return plates.map(([fill, width, height]) => {
    const left = side > 0 ? at : at - width;
    at += side * (width + 2);
    return (
      <rect
        key={fill}
        x={left}
        y={244 - height / 2}
        width={width}
        height={height}
        rx="5"
        fill={fill}
      />
    );
  });
}

function BehindProps({ place }) {
  if (place === "trail")
    return (
      <g>
        <rect x="142" y="96" width="122" height="142" rx="30" fill="#c8402f" />
        <rect x="150" y="80" width="106" height="30" rx="15" fill="#e8a33a" />
        <path d="M96 440 L108 392 L142 378 L186 384 L204 440Z" fill="#5c6675" />
        <path d="M142 378 L186 384 L204 440 L160 440Z" fill="#475060" />
      </g>
    );
  if (place === "camp")
    return (
      <rect x="86" y="408" width="228" height="26" rx="13" fill="#c8402f" />
    );
  return null;
}

function FrontProps({ place }) {
  const { skin } = useFigure();
  if (place === "stand") return null;
  if (place === "gym")
    return (
      <g>
        <rect x="8" y="240" width="384" height="8" rx="4" fill="#dfe5ec" />
        <Plates x={78} side={-1} />
        <Plates x={322} side={1} />
        <circle cx="146" cy="244" r="11" fill={skin} />
        <circle cx="254" cy="244" r="11" fill={skin} />
      </g>
    );
  if (place === "court")
    return (
      <g>
        <path
          d="M274 66 L291 -12"
          stroke="#1d2433"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <g transform="translate(300 -52) rotate(12)">
          <ellipse
            rx="31"
            ry="41"
            fill="rgb(255 255 255 / 0.28)"
            stroke="#e2503a"
            strokeWidth="6"
          />
          <path
            d="M-20 -26V26M-10 -34V34M0 -38V38M10 -34V34M20 -26V26M-26 -20H26M-29 -8H29M-29 6H29M-26 20H26"
            stroke="#fff"
            strokeWidth="1.4"
          />
        </g>
        <circle cx="276" cy="58" r="11" fill={skin} />
        <g transform="translate(150 -34) rotate(-38)">
          <path d="M-13 -26 L13 -26 L7 0 L-7 0Z" fill="#fff" />
          <path
            d="M-5 -26 L-3 0M5 -26 L3 0"
            stroke="#c3cede"
            strokeWidth="1.6"
          />
          <path d="M-7 0 Q0 14 7 0Z" fill="#e2503a" />
        </g>
      </g>
    );
  if (place === "trail")
    return (
      <g>
        <path
          d="M160 116 Q154 160 166 196M240 118 Q248 160 234 198"
          stroke="#8f2c20"
          strokeWidth="9"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M290 196 L316 432"
          stroke="#e8eef4"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="294" cy="232" r="11" fill={skin} />
      </g>
    );
  return (
    <g>
      <rect x="183" y="290" width="34" height="32" rx="6" fill="#e8a33a" />
      <path
        d="M192 280 q-7 -10 0 -19 M208 280 q-7 -10 0 -19"
        className="scene-steam"
        stroke="#fff"
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="184" cy="312" r="11" fill={skin} />
      <circle cx="216" cy="312" r="11" fill={skin} />
    </g>
  );
}

/** Front view with every zone in its own colour: `paint` is { left_arm, right_arm, trunk, left_leg, right_leg }. */
export function BodyFigure({ paint, onSelect }) {
  const look = useFigure();
  const j = joints("stand");
  const zone = (key, children) => (
    <g
      key={key}
      fill={paint[key]}
      style={{ cursor: "pointer" }}
      onClick={() => onSelect(key)}
    >
      {children}
    </g>
  );
  return (
    <svg className="body-figure" viewBox="96 8 208 442" aria-hidden="true">
      <ellipse
        cx="200"
        cy="440"
        rx="96"
        ry="9"
        fill="rgb(var(--tint) / 0.12)"
      />
      <HairBack head={j.head} tilt={0} />
      {["left", "right"].map((side, i) => {
        const [knee, ankle] = j.legs[i];
        return zone(
          `${side}_leg`,
          <>
            <Limb from={j.hips[i]} to={knee} r1={27} r2={17} />
            <Limb from={knee} to={ankle} r1={16} r2={9} />
            <Limb
              from={between(knee, ankle, 0.16)}
              to={between(knee, ankle, 0.58)}
              r1={18}
              r2={11}
            />
            <path
              fill={KIT.shorts}
              d={`M${ankle[0] - 11} ${ankle[1] + 2}h22q4 10 2 17h-26q-2 -7 2 -17Z`}
            />
          </>,
        );
      })}
      {zone(
        "trunk",
        <path
          transform={`translate(${j.hip[0]} ${j.hip[1]})`}
          d={
            look.isWoman
              ? TORSOS.woman.body
              : "M-20 -132 Q-50 -130 -62 -108 Q-48 -62 -35 -34 Q-36 -10 -42 10 Q0 26 42 10 Q36 -10 35 -34 Q48 -62 62 -108 Q50 -130 20 -132 Q0 -118 -20 -132Z"
          }
        />,
      )}
      <Head head={j.head} neck={j.neck} tilt={0} />
      {["left", "right"].map((side, i) => {
        const [elbow, hand] = j.arms[i];
        return zone(
          `${side}_arm`,
          <>
            <Limb from={j.shoulders[i]} to={elbow} r1={20} r2={13} />
            <Limb from={elbow} to={hand} r1={14} r2={9} />
            <circle cx={hand[0]} cy={hand[1]} r="12" fill={look.skin} />
          </>,
        );
      })}
    </svg>
  );
}

export function Athlete({ place, muscles }) {
  const { isWoman } = useFigure();
  const j = joints(place);
  const worked = new Set(muscles);
  const inset = isWoman ? 7 : 0;
  const arm = (i) => (
    <Arm
      shoulder={[
        j.shoulders[i][0] + (i === 0 ? inset : -inset),
        j.shoulders[i][1],
      ]}
      elbow={j.arms[i][0]}
      hand={j.arms[i][1]}
      armWorked={worked.has("Arms")}
      shoulderWorked={worked.has("Shoulders")}
      far={i === 1}
    />
  );
  const leg = (i) => (
    <Leg
      hip={j.hips[i]}
      knee={j.legs[i][0]}
      ankle={j.legs[i][1]}
      worked={worked.has("Legs")}
      facing={i === 0 ? -1 : 1}
      far={i === 1}
    />
  );
  return (
    <svg className="scene-athlete" viewBox="0 0 400 460" aria-hidden="true">
      <ellipse cx="200" cy="442" rx="132" ry="13" fill="rgb(6 12 28 / 0.32)" />
      <BehindProps place={place} />
      <HairBack head={j.head} tilt={j.tilt} />
      {leg(1)}
      {leg(0)}
      <Torso hip={j.hip} tilt={j.tilt} worked={worked} />
      <Head head={j.head} neck={j.neck} tilt={j.tilt} />
      {arm(1)}
      {arm(0)}
      <FrontProps place={place} />
    </svg>
  );
}
