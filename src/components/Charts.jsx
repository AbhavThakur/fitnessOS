import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "#10131d",
  border: "1px solid rgba(255,255,255,0.16)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "#f5f7fb",
  boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
};

export function SmoothTrendChart({
  data,
  unit = "",
  color = "#ffb82e",
  emptyText,
}) {
  if (!data || data.length === 0) {
    return (
      <div className="empty-state">
        <p className="small muted">{emptyText || "Not enough data yet."}</p>
      </div>
    );
  }

  const gradId = `areaGrad_${color.replace("#", "")}`;
  const vals = data.map((d) => Number(d.value));
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const domain =
    minV === maxV ? [Math.max(0, minV - 1.5), maxV + 1.5] : ["auto", "auto"];

  return (
    <div style={{ width: "100%", height: 195 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.34} />
              <stop offset="95%" stopColor={color} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            domain={domain}
            unit={unit}
            width={56}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(val) => [`${val}${unit}`, "Value"]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.5}
            animationDuration={350}
            fill={`url(#${gradId})`}
            dot={{ r: 4, fill: color, stroke: "#050608", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "#fff", stroke: color, strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HeartRateChart({ data }) {
  return (
    <div style={{ width: "100%", height: 170 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="heartRateGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#fb7185" stopOpacity={0.34} />
              <stop offset="95%" stopColor="#fb7185" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="min"
            type="number"
            domain={[0, "dataMax"]}
            tickFormatter={(v) => `${Math.round(v)}m`}
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            domain={["dataMin - 8", "dataMax + 8"]}
            allowDecimals={false}
            width={36}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(v) => `${Math.round(v)} min in`}
            formatter={(val) => [`${val} bpm`, "Heart rate"]}
          />
          <Area
            type="monotone"
            dataKey="bpm"
            stroke="#fb7185"
            strokeWidth={2}
            animationDuration={350}
            fill="url(#heartRateGrad)"
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({ values, color }) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values
    .map(
      (v, i) =>
        `${((i / (values.length - 1)) * 100).toFixed(1)},${(22 - ((v - min) / span) * 18).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      className="sparkline"
      aria-hidden="true"
    >
      <polygon points={`0,24 ${points} 100,24`} fill={color} opacity="0.12" />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function WeeklySportChart({ rows, series }) {
  const peak = Math.max(
    ...rows.map((r) => series.reduce((sum, s) => sum + (r[s.key] || 0), 0)),
  );
  const stepHours = Math.max(1, Math.ceil(peak / 60 / 4));
  const ticks = Array.from({ length: 5 }, (_, i) => i * stepHours * 60).filter(
    (v) => v < peak + stepHours * 60,
  );
  return (
    <div style={{ width: "100%", height: 190 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          margin={{ top: 10, right: 4, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={34}
            ticks={ticks}
            domain={[0, ticks.at(-1)]}
            tickFormatter={(v) => `${v / 60}h`}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            labelFormatter={(v) => `Week of ${v}`}
            formatter={(val, name) => [`${val} min`, name]}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId="sport"
              fill={s.color}
              maxBarSize={30}
              animationDuration={400}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FitnessChart({ data }) {
  return (
    <div style={{ width: "100%", height: 195 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="fitnessGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10f58c" stopOpacity={0.34} />
              <stop offset="95%" stopColor="#10f58c" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={30}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="fatigue"
            name="Fatigue"
            stroke="#fb7185"
            strokeWidth={2}
            strokeDasharray="5 4"
            fill="none"
            dot={false}
          />
          <Area
            type="monotone"
            dataKey="fitness"
            name="Fitness"
            stroke="#10f58c"
            strokeWidth={2.5}
            fill="url(#fitnessGrad)"
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ConsistencyBarChart({
  data,
  accentColor = "#ffb82e",
  hitColor = "#10f58c",
}) {
  if (!data || data.length === 0) return null;
  return (
    <div style={{ width: "100%", height: 190 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#8d96ad"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            formatter={(val) => [`${val} sessions`, "Completed"]}
          />
          <Bar dataKey="count" radius={[7, 7, 3, 3]} maxBarSize={38}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={
                  entry.hit
                    ? hitColor
                    : entry.count > 0
                      ? accentColor
                      : "rgba(255,255,255,0.08)"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
