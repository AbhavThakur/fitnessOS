import React, { useId } from "react";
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
  backgroundColor: "var(--bg-card-hover)",
  border: "1px solid var(--border-strong)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--text)",
};
const tooltipProps = {
  contentStyle: tooltipStyle,
  itemStyle: { color: "var(--text)" },
  cursor: { stroke: "var(--border-strong)" },
};
const axisProps = {
  stroke: "var(--text-muted)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
};

export function DailyTrendChart({ points, color, name, format, isBar }) {
  const gradId = `trend${useId().replace(/\W/g, "")}`;
  const known = points.filter((p) => p.value != null).length;
  const Chart = isBar ? BarChart : AreaChart;
  return (
    <div style={{ width: "100%", height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <Chart
          data={points}
          margin={{ top: 10, right: 6, left: 0, bottom: 0 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.26} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...axisProps} minTickGap={34} />
          <YAxis
            {...axisProps}
            width={isBar ? 58 : 46}
            tickCount={4}
            tickFormatter={format}
            domain={isBar ? [0, "auto"] : ["auto", "auto"]}
          />
          <Tooltip
            {...tooltipProps}
            cursor={isBar ? { fill: "var(--border)" } : tooltipProps.cursor}
            formatter={(v) => [format(v), name]}
          />
          {isBar ? (
            <Bar
              dataKey="value"
              fill={color}
              radius={[5, 5, 0, 0]}
              maxBarSize={28}
              animationDuration={400}
            />
          ) : (
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2.5}
              fill={`url(#${gradId})`}
              connectNulls
              dot={known <= 14 ? { r: 3, fill: color, strokeWidth: 0 } : false}
              activeDot={{ r: 5, fill: color, stroke: "var(--bg-card)" }}
              animationDuration={400}
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}

export function SmoothTrendChart({
  data,
  unit = "",
  color = "var(--accent)",
  emptyText,
}) {
  const gradId = `area${useId().replace(/\W/g, "")}`;
  if (!data || data.length === 0) {
    return (
      <div className="empty-state">
        <p className="small muted">{emptyText || "Not enough data yet."}</p>
      </div>
    );
  }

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
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} domain={domain} unit={unit} width={56} />
          <Tooltip
            {...tooltipProps}
            formatter={(val) => [`${val}${unit}`, "Value"]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.5}
            animationDuration={350}
            fill={`url(#${gradId})`}
            dot={{
              r: 4,
              fill: color,
              stroke: "var(--bg-card)",
              strokeWidth: 2,
            }}
            activeDot={{ r: 6, fill: color, stroke: "var(--bg-card)" }}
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
              <stop offset="5%" stopColor="var(--danger)" stopOpacity={0.3} />
              <stop offset="95%" stopColor="var(--danger)" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            {...axisProps}
            dataKey="min"
            type="number"
            domain={[0, "dataMax"]}
            tickFormatter={(v) => `${Math.round(v)}m`}
          />
          <YAxis
            {...axisProps}
            domain={["dataMin - 8", "dataMax + 8"]}
            allowDecimals={false}
            width={36}
          />
          <Tooltip
            {...tooltipProps}
            labelFormatter={(v) => `${Math.round(v)} min in`}
            formatter={(val) => [`${val} bpm`, "Heart rate"]}
          />
          <Area
            type="monotone"
            dataKey="bpm"
            stroke="var(--danger)"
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
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis
            {...axisProps}
            width={34}
            ticks={ticks}
            domain={[0, ticks.at(-1)]}
            tickFormatter={(v) => `${v / 60}h`}
          />
          <Tooltip
            {...tooltipProps}
            cursor={{ fill: "var(--border)" }}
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
              <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} width={30} />
          <Tooltip {...tooltipProps} />
          <Area
            type="monotone"
            dataKey="fatigue"
            name="Fatigue"
            stroke="var(--danger)"
            strokeWidth={2}
            strokeDasharray="5 4"
            fill="none"
            dot={false}
          />
          <Area
            type="monotone"
            dataKey="fitness"
            name="Fitness"
            stroke="var(--accent)"
            strokeWidth={2.5}
            fill="url(#fitnessGrad)"
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ConsistencyBarChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <div style={{ width: "100%", height: 190 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} allowDecimals={false} />
          <Tooltip
            {...tooltipProps}
            cursor={{ fill: "var(--border)" }}
            formatter={(val) => [`${val} sessions`, "Completed"]}
          />
          <Bar dataKey="count" radius={[7, 7, 3, 3]} maxBarSize={38}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={
                  entry.hit
                    ? "var(--action)"
                    : entry.count > 0
                      ? "var(--border-strong)"
                      : "var(--border)"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
