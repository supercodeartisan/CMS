import { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export type DataPoint = { label: string; count: number };

type DashboardAreaChartProps = {
  title: string;
  data: DataPoint[];
  series1Name: string;
  series2Name: string;
  timeframe: "month" | "week";
  onTimeframeChange: (value: "month" | "week") => void;
  series1Color?: string;
  series2Color?: string;
  /** Optional unique id for gradient defs when multiple charts on page */
  chartId?: string;
};

export function DashboardAreaChart({
  title,
  data,
  series1Name,
  series2Name,
  timeframe,
  onTimeframeChange,
  series1Color = "#93c5fd",
  series2Color = "#2563eb",
  chartId = "chart",
}: DashboardAreaChartProps) {
  const id1 = `${chartId}-${series1Name.replace(/\s+/g, "-")}`;
  const id2 = `${chartId}-${series2Name.replace(/\s+/g, "-")}`;

  const chartData = useMemo(() => {
    let cumulative = 0;
    return data.map((d) => {
      cumulative += d.count;
      return {
        name: d.label,
        [series1Name]: cumulative,
        [series2Name]: d.count,
      };
    });
  }, [data, series1Name, series2Name]);

  const yMax = useMemo(() => {
    if (chartData.length === 0) return 100;
    const max1 = Math.max(...chartData.map((d) => Number(d[series1Name] ?? 0)));
    const max2 = Math.max(...chartData.map((d) => Number(d[series2Name] ?? 0)));
    const m = Math.max(max1, max2);
    return m <= 0 ? 100 : Math.ceil(m * 1.1);
  }, [chartData, series1Name, series2Name]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-800">{title}</h3>
        <div className="flex rounded-md border border-slate-200 bg-slate-50/50 p-0.5">
          <button
            type="button"
            onClick={() => onTimeframeChange("month")}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
              timeframe === "month"
                ? "bg-sky-500 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => onTimeframeChange("week")}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
              timeframe === "week"
                ? "bg-sky-500 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Week
          </button>
        </div>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={id1} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series1Color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={series1Color} stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id={id2} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={series2Color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={series2Color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 12, fill: "#64748b" }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickLine={false}
            />
            <YAxis
              domain={[0, yMax]}
              allowDecimals={false}
              tick={{ fontSize: 12, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              width={32}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
              }}
              labelStyle={{ fontWeight: 600, color: "#334155" }}
              formatter={(value: number | undefined) => [value ?? 0, undefined]}
              labelFormatter={(label) => `Period: ${label}`}
            />
            <Legend
              wrapperStyle={{ paddingTop: 12 }}
              iconType="circle"
              iconSize={8}
              formatter={(value) => <span className="text-sm text-slate-600">{value}</span>}
            />
            <Area
              type="monotone"
              dataKey={series1Name}
              stroke={series1Color}
              strokeWidth={2}
              fill={`url(#${id1})`}
            />
            <Area
              type="monotone"
              dataKey={series2Name}
              stroke={series2Color}
              strokeWidth={2}
              fill={`url(#${id2})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
