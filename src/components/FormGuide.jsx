import React, { useEffect, useState } from "react";
import { useFigure } from "../lib/avatar";
import { demoJoints } from "../lib/formDemo";

const SHORTS = "#1c2b4a";
const SHORTS_FAR = "#121d35";
const IRON = "#dfe5ec";
const LOOP_MS = 3200;

const xy = ([x, y]) => [x * 100, y * 100];
const part = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function Line({ from, to, width, color }) {
  const [x1, y1] = xy(from);
  const [x2, y2] = xy(to);
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
}

function Leg({ half, far, isSide }) {
  const look = useFigure();
  const { hip, knee, ankle } = half;
  const skin = far ? look.skinShade : look.skin;
  const shin = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]);
  // Square to the shin, so it also points down in a push-up
  const toe = isSide
    ? [
        ankle[0] + ((ankle[1] - knee[1]) / shin) * 0.07,
        ankle[1] - ((ankle[0] - knee[0]) / shin) * 0.07,
      ]
    : ankle;
  return (
    <>
      <Line from={knee} to={ankle} width={6} color={skin} />
      <Line from={hip} to={knee} width={9} color={skin} />
      <Line
        from={hip}
        to={part(hip, knee, 0.62)}
        width={11}
        color={far ? SHORTS_FAR : SHORTS}
      />
      <Line from={ankle} to={toe} width={isSide ? 6 : 8} color="#fff" />
    </>
  );
}

function Arm({ half }) {
  const look = useFigure();
  const { shoulder, elbow, wrist } = half;
  return (
    <>
      <Line from={shoulder} to={elbow} width={6} color={look.skin} />
      <Line
        from={shoulder}
        to={part(shoulder, elbow, look.isWoman ? 0.2 : 0.4)}
        width={8}
        color={look.shirt}
      />
      <Line from={elbow} to={wrist} width={5} color={look.skin} />
    </>
  );
}

function Weight({ prop, near, far, isSide, box }) {
  const [x, y] = xy(near.wrist);
  if (prop === "plate" || prop === "plate-shoulder") {
    const [cx, cy] = prop === "plate" ? [x, y] : xy(near.shoulder);
    return (
      <g>
        <circle cx={cx} cy={cy} r="10.5" fill="#d9372c" />
        <circle cx={cx} cy={cy} r="3" fill={IRON} />
      </g>
    );
  }
  if (prop === "dumbbell")
    return [near, ...(isSide ? [] : [far])].map((half) => {
      const [hx, hy] = xy(half.wrist);
      return (
        <g key={hx}>
          <rect x={hx - 7} y={hy - 1.5} width="14" height="3" fill={IRON} />
          <rect
            x={hx - 9}
            y={hy - 4.5}
            width="5"
            height="9"
            rx="1.5"
            fill="#ffc93c"
          />
          <rect
            x={hx + 4}
            y={hy - 4.5}
            width="5"
            height="9"
            rx="1.5"
            fill="#ffc93c"
          />
        </g>
      );
    });
  if (prop === "bar") {
    const [fx] = xy(far.wrist);
    const reach = isSide ? 4 : Math.abs(x - fx) / 2 + 9;
    const middle = isSide ? x : (x + fx) / 2;
    return (
      <rect
        x={middle - reach}
        y={y - 2}
        width={reach * 2}
        height="4"
        rx="2"
        fill={IRON}
      />
    );
  }
  if (prop === "rail")
    return <rect x={x - 13} y={y} width="26" height="4" rx="2" fill={IRON} />;
  const end =
    prop === "cable-high" ? [box.x + box.w, box.y] : [box.x + box.w, y];
  return (
    <line
      x1={x}
      y1={y}
      x2={end[0]}
      y2={end[1]}
      stroke={IRON}
      strokeWidth="1.8"
    />
  );
}

function Chair({ move, floor }) {
  const [x, y] = xy(demoJoints(move, 0).near.hip);
  return (
    <path
      d={`M${x - 13} ${y - 26}V${floor}M${x - 13} ${y + 7}H${x + 13}V${floor}`}
      fill="none"
      stroke="#8fc4b1"
      strokeWidth="3.5"
    />
  );
}

/** The picture never jumps, because the frame fits the whole movement. */
function frameOf(move) {
  const points = [0, 0.25, 0.5, 0.75, 1].flatMap((t) => {
    const { near, far } = demoJoints(move, t);
    return [...Object.values(near), ...Object.values(far)].map(xy);
  });
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs) - 14;
  const y = Math.min(...ys) - 12;
  const w = Math.max(...xs) + 14 - x;
  const h = Math.max(...ys) + 7 - y;
  const size = Math.max(w, h);
  return { x: x - (size - w) / 2, y: y - (size - h), w: size, h: size };
}

function useLoop(isMoving, still) {
  const [t, setT] = useState(isMoving ? 0 : still);
  useEffect(() => {
    if (
      !isMoving ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return undefined;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const turn = ((now - start) % LOOP_MS) / LOOP_MS;
      setT((1 - Math.cos(turn * 2 * Math.PI)) / 2);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isMoving]);
  return t;
}

/** A person doing the exercise, drawn from the same angles the counter is tested with. */
export function FormGuide({ move, isMoving = false, still = 1 }) {
  const look = useFigure();
  const t = useLoop(isMoving, still);
  const { near, far } = demoJoints(move, t);
  const isSide = move.view === "side";
  const box = frameOf(move);
  const [headX, headY] = xy(near.head);
  const headTurn = isSide
    ? (Math.atan2(
        near.head[0] - near.shoulder[0],
        near.shoulder[1] - near.head[1],
      ) *
        180) /
      Math.PI
    : 0;
  const floor = box.y + box.h - 4;
  const hip = xy(isSide ? near.hip : part(near.hip, far.hip, 0.5));

  return (
    <svg
      className="form-guide"
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      aria-hidden="true"
    >
      <rect x={box.x} y={floor} width={box.w} height="4" fill="#0f4f3c" />
      {move.seat && (
        <rect
          x={hip[0] - (isSide ? 14 : 15)}
          y={hip[1] + 5}
          width={isSide ? 24 : 30}
          height={Math.max(4, floor - hip[1] - 5)}
          rx="3"
          fill="#0f4f3c"
        />
      )}
      {move.prop === "chair" && <Chair move={move} floor={floor} />}
      <Leg half={far} far={isSide} isSide={isSide} />
      {!isSide && <Leg half={near} />}
      {isSide ? (
        <Line
          from={near.hip}
          to={near.shoulder}
          width={look.isWoman ? 12 : 14}
          color={look.shirt}
        />
      ) : (
        <polygon
          points={[near.shoulder, far.shoulder, far.hip, near.hip]
            .map((p) => xy(p).join(","))
            .join(" ")}
          fill={look.shirt}
          stroke={look.shirt}
          strokeWidth="8"
          strokeLinejoin="round"
        />
      )}
      <g transform={`translate(${headX} ${headY}) rotate(${headTurn})`}>
        {look.hairStyle === "long" && (
          <path
            d={
              isSide ? "M-2 -7q-10 2 -8 18h7Z" : "M-9 12v-12a9 9 0 0 1 18 0v12Z"
            }
            fill={look.hair}
          />
        )}
        {look.hairStyle === "ponytail" && (
          <path
            d={
              isSide
                ? "M-5 -4q-10 0 -6 12q2 -6 6 -6Z"
                : "M5 -5q9 1 5 14q-1 -7 -5 -8Z"
            }
            fill={look.hair}
          />
        )}
        {look.hairStyle === "bun" && (
          <circle cx={isSide ? -5 : 0} cy="-8" r="3.6" fill={look.hair} />
        )}
        <circle r="6.8" fill={look.skin} />
        {isSide && <path d="M6 -1.5l3.2 3.2l-3.6 1.300z" fill={look.skin} />}
        <path
          d="M-7 1a7 7.400 0 0 1 14 -1.500q-4 -2.500 -8 -1.500q-3.500 1 -6 3Z"
          fill={look.hair}
        />
      </g>
      {isSide && <Leg half={near} isSide />}
      {!isSide && <Arm half={far} />}
      <Arm half={near} />
      {move.prop && move.prop !== "chair" && (
        <Weight
          prop={move.prop}
          near={near}
          far={far}
          isSide={isSide}
          box={box}
        />
      )}
    </svg>
  );
}
