import React from "react";
import { useFigure } from "../lib/avatar";

const SHORTS = "#1c2b4a";
const SUN = "#ffc93c";
const FLOOR = "#0f4f3c";

const TURNED = { back: 0, side: 90, front: 180 };
const TURN_TEXT = {
  side: "Your side to the phone",
  front: "Face the phone",
  back: "Your back to the phone",
};
const PHONE_Y = { chest: 58, hip: 84, knee: 111, floor: 130 };
const HEIGHT_TEXT = {
  chest: "Phone at chest height",
  hip: "Phone at hip height",
  knee: "Phone at knee height",
  floor: "Phone on the floor",
};

function FromAbove({ move }) {
  const { skin, shirt, hair } = useFigure();
  const isLying = move.phone === "floor";
  return (
    <svg viewBox="0 0 150 150" aria-hidden="true">
      <polygon points="75,132 8,14 142,14" fill={SUN} opacity="0.24" />
      <line
        x1="75"
        y1="122"
        x2="75"
        y2="76"
        stroke={SUN}
        strokeWidth="2.5"
        strokeDasharray="5 6"
      />
      <g
        transform={`translate(${isLying ? 96 : 75} 48) rotate(${TURNED[move.view]})`}
      >
        {isLying && (
          <>
            <rect x="-9" y="34" width="8" height="40" rx="4" fill={skin} />
            <rect x="1" y="34" width="8" height="40" rx="4" fill={skin} />
            <rect x="-11" y="0" width="22" height="42" rx="9" fill={shirt} />
          </>
        )}
        <ellipse rx="22" ry="8.5" fill={shirt} />
        <g transform={isLying ? "translate(0 -13)" : undefined}>
          <path d="M-4 -8L0 -15L4 -8Z" fill={skin} />
          <circle r="9" fill={hair} />
        </g>
      </g>
      <rect x="64" y="130" width="22" height="9" rx="3" fill={SUN} />
    </svg>
  );
}

function OnBack() {
  const { skin, shirt, hair } = useFigure();
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M104 134L122 108L130 137"
        fill="none"
        stroke={skin}
        strokeWidth="8"
      />
      <path d="M104 134L113 121" stroke={SHORTS} strokeWidth="12" />
      <path d="M74 134H101" stroke={shirt} strokeWidth="15" />
      <circle cx="57" cy="132" r="9" fill={skin} />
      <path d="M53 124a9 9 0 0 0 1 17q2 -8 -1 -17Z" fill={hair} />
    </g>
  );
}

function FromTheSide({ height, isOnBack }) {
  const { skin, shirt, hair } = useFigure();
  const y = PHONE_Y[height];
  return (
    <svg viewBox="0 0 150 150" aria-hidden="true">
      <rect y="142" width="150" height="8" fill={FLOOR} />
      {isOnBack ? (
        <OnBack />
      ) : height === "floor" ? (
        <g strokeLinecap="round">
          <path d="M74 116L138 134" stroke={skin} strokeWidth="8" />
          <path d="M92 121L112 127" stroke={SHORTS} strokeWidth="12" />
          <path d="M70 114L92 121" stroke={shirt} strokeWidth="15" />
          <path d="M70 116V137H58" fill="none" stroke={skin} strokeWidth="6" />
          <circle cx="55" cy="106" r="9" fill={skin} />
          <path d="M47 102a9 9 0 0 1 17 3q-8 -5 -17 -3Z" fill={hair} />
        </g>
      ) : (
        <>
          <g strokeLinecap="round">
            <path d="M112 84V138" stroke={skin} strokeWidth="9" />
            <path d="M112 84V108" stroke={SHORTS} strokeWidth="13" />
            <path d="M112 52V82" stroke={shirt} strokeWidth="17" />
            <path d="M112 54V88" stroke={skin} strokeWidth="6" />
          </g>
          <circle cx="112" cy="31" r="10" fill={skin} />
          <path d="M102 30a10 10 0 0 1 20 0q-10 -6 -20 0Z" fill={hair} />
        </>
      )}
      <line
        x1="38"
        y1={y}
        x2={height === "floor" ? 52 : 98}
        y2={y}
        stroke={SUN}
        strokeWidth="2.5"
        strokeDasharray="5 6"
      />
      {height !== "floor" && (
        <path
          d={`M28 ${y + 10}V142M18 142H38`}
          stroke="#8fc4b1"
          strokeWidth="3"
        />
      )}
      <rect x="23" y={y - 12} width="10" height="24" rx="3" fill={SUN} />
    </svg>
  );
}

/** Where the phone goes and which way to turn. */
export function FormSetup({ move }) {
  return (
    <div className="form-setup">
      <figure>
        <FromAbove move={move} />
        <figcaption>{TURN_TEXT[move.view]}</figcaption>
      </figure>
      <figure>
        <FromTheSide height={move.phone} isOnBack={move.isOnBack} />
        <figcaption>{HEIGHT_TEXT[move.phone]}</figcaption>
      </figure>
    </div>
  );
}
