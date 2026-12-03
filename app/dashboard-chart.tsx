"use client";

import useSWR from "swr";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { DashboardChartSpec } from "./dashboard-spec";

type Row = { x: string; value: number };
type DashboardResponse = { spec: DashboardChartSpec; rows: Row[]; fetchedAt: string; source: "demo" | "sample"; error?: string };

const fetcher = async (url: string): Promise<DashboardResponse> => {
  const response = await fetch(url, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Chart data could not be loaded.");
  return body as DashboardResponse;
};

const chartColors = ["#b9853e", "#398b8c", "#e99e54", "#84bdb4", "#bba076", "#728e9c"];
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fetchedAtFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const metricLabels: Record<DashboardChartSpec["metric"], string> = {
  sessions: "Sessions",
  engaged_sessions: "Engaged sessions",
  event_count: "Events",
  key_events: "Key events",
  revenue: "Sample revenue",
  transactions: "Transactions",
  engagement_duration: "Engagement duration",
};

function formatPeriod(value: string) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, match[3] ? Number(match[3]) : 1);
  return new Intl.DateTimeFormat("en-US", match[3] ? { month: "short", day: "numeric" } : { month: "short", year: "2-digit" }).format(date);
}

function displayField(field: DashboardChartSpec["xField"]) {
  return field === "period" ? "Date" : "Channel";
}

export default function DashboardChart({ dashboardId }: { dashboardId: string }) {
  const { data, error, isLoading } = useSWR<DashboardResponse>(`/api/dashboards/${encodeURIComponent(dashboardId)}/data`, fetcher, { revalidateOnFocus: true });

  if (isLoading) return <section className="chat-chart" aria-live="polite"><h2>Loading chart…</h2></section>;
  if (error) return <section className="chat-chart" role="alert"><h2>Chart data unavailable</h2><p>{error.message}</p></section>;
  if (!data) return null;

  const { spec, rows } = data;
  const metricName = metricLabels[spec.metric];
  const chartRows = rows.map((row) => ({ ...row, label: spec.xField === "period" ? formatPeriod(row.x) : row.x }));
  const titleId = `dashboard-chart-${dashboardId}`;
  const tooltipStyle = { borderRadius: 10, border: "1px solid #ded9cf", boxShadow: "0 8px 24px #3025151a", padding: "10px 13px" };

  return <section className="chat-chart" aria-labelledby={titleId}>
    <div className="chat-chart-heading">
      <div><h2 id={titleId}>{spec.title}</h2><p>{metricName} by {displayField(spec.xField).toLowerCase()}</p></div>
      <span className={`dashboard-chart-source ${data.source === "demo" ? "is-demo" : "is-sample"}`}>{data.source === "demo" ? "Synthetic preview" : `BigQuery sample data · as of ${fetchedAtFormat.format(new Date(data.fetchedAt))}`}</span>
    </div>
    {rows.length === 0 ? <p className="dashboard-chart-empty">No matching data was returned for this chart.</p> : <>
      <div className="dashboard-chart-visual" role="img" aria-label={`${spec.title}, ${spec.chartType} chart of ${metricName} by ${displayField(spec.xField).toLowerCase()}`}>
        <ResponsiveContainer width="100%" height={300}>
          {spec.chartType === "pie" ? <PieChart>
            <Pie data={chartRows} dataKey={spec.yField} nameKey="label" outerRadius={100} innerRadius={54} paddingAngle={2} label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(0)}%`}>
              {chartRows.map((row, index) => <Cell key={`${row.label}-${index}`} fill={chartColors[index % chartColors.length]} />)}
            </Pie>
            <Tooltip formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} />
            <Legend verticalAlign="bottom" />
          </PieChart> : spec.chartType === "line" ? <LineChart data={chartRows} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#e8e5de" strokeDasharray="3 5" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d5cc" }} tick={{ fill: "#777268", fontSize: 12 }} dy={8} />
            <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "#777268", fontSize: 12 }} tickFormatter={(value: number) => compactFormat.format(value)} />
            <Tooltip labelFormatter={(label) => String(label)} formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} cursor={{ stroke: "#c9c4b9", strokeDasharray: "3 3" }} />
            <Line type="monotone" dataKey={spec.yField} name={metricName} stroke="#398b8c" strokeWidth={3} dot={{ r: 4, fill: "#fffefa", strokeWidth: 3 }} activeDot={{ r: 6, fill: "#398b8c", stroke: "#fffefa", strokeWidth: 2 }} />
          </LineChart> : <BarChart data={chartRows} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#e8e5de" strokeDasharray="3 5" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d5cc" }} tick={{ fill: "#777268", fontSize: 12 }} dy={8} />
            <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "#777268", fontSize: 12 }} tickFormatter={(value: number) => compactFormat.format(value)} />
            <Tooltip labelFormatter={(label) => String(label)} formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} cursor={{ fill: "#f4f0e9" }} />
            <Bar dataKey={spec.yField} name={metricName} fill="#b9853e" radius={[5, 5, 0, 0]} maxBarSize={56} />
          </BarChart>}
        </ResponsiveContainer>
      </div>
      <details className="dashboard-chart-details"><summary>View chart data</summary><div className="dashboard-chart-table-wrap"><table><thead><tr><th>{displayField(spec.xField)}</th><th>{metricName}</th></tr></thead><tbody>{chartRows.map((row, index) => <tr key={`${row.label}-${index}`}><td>{row.label}</td><td>{numberFormat.format(row.value)}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}
