"use client";

import useSWR from "swr";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { DashboardChartSpec, DashboardMetric } from "./dashboard-spec";

type Row = { x: string; breakdown: string | null; values: Partial<Record<DashboardMetric, number>> };
type DashboardResponse = { spec: DashboardChartSpec; rows: Row[]; fetchedAt: string; source: "demo" | "sample"; error?: string };
type ChartPoint = Record<string, string | number> & { x: string; label: string };
type Series = { key: string; label: string; color: string; metric: DashboardMetric };

const fetcher = async (url: string): Promise<DashboardResponse> => {
  const response = await fetch(url, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Chart data could not be loaded.");
  return body as DashboardResponse;
};

const chartColors = ["#b9853e", "#398b8c", "#e99e54", "#84bdb4", "#bba076", "#728e9c", "#9f7bb5"];
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const metricLabels: Record<DashboardMetric, string> = {
  sessions: "Sessions",
  engaged_sessions: "Engaged sessions",
  event_count: "Events",
  key_events: "Key events",
  revenue: "Sample revenue",
  transactions: "Transactions",
  engagement_duration: "Engagement duration",
};
const breakdownLabels: Record<NonNullable<DashboardChartSpec["breakdownField"]>, string> = {
  campaign: "Campaign",
  channel: "Channel",
  source_medium: "Source / medium",
  source_platform: "Source platform",
  device: "Device",
};

function formatPeriod(value: string) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, match[3] ? Number(match[3]) : 1);
  return new Intl.DateTimeFormat("en-US", match[3] ? { month: "short", day: "numeric" } : { month: "short", year: "2-digit" }).format(date);
}

function xFieldLabel(field: DashboardChartSpec["xField"]) {
  return field === "period" ? "Date" : "Channel";
}

function metricValue(row: Row, metric: DashboardMetric) {
  return Number(row.values[metric] ?? 0);
}

function buildChartModel(spec: DashboardChartSpec, rows: Row[]) {
  let series: Series[];
  let breakdownOrder: string[] = [];

  if (spec.breakdownField) {
    const totals = new Map<string, number>();
    for (const row of rows) {
      const label = row.breakdown || "Unassigned";
      totals.set(label, (totals.get(label) ?? 0) + metricValue(row, spec.metrics[0]));
    }
    breakdownOrder = [...totals].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label]) => label);
    const hasOther = totals.size > breakdownOrder.length;
    const displayedBreakdowns = [...breakdownOrder, ...(hasOther ? ["Other"] : [])];
    series = displayedBreakdowns.flatMap((breakdown, breakdownIndex) => spec.metrics.map((metric, metricIndex) => ({
      key: `series_${breakdownIndex}_${metricIndex}`,
      label: spec.metrics.length > 1 ? `${breakdown} · ${metricLabels[metric]}` : breakdown,
      color: chartColors[(breakdownIndex * Math.max(1, spec.metrics.length) + metricIndex) % chartColors.length],
      metric,
    })));
  } else {
    series = spec.metrics.map((metric, index) => ({ key: metric, label: metricLabels[metric], color: chartColors[index % chartColors.length], metric }));
  }

  const points = new Map<string, ChartPoint>();
  for (const row of rows) {
    const label = spec.xField === "period" ? formatPeriod(row.x) : row.x;
    const point: ChartPoint = points.get(row.x) ?? { x: row.x, label };
    const breakdownLabel = row.breakdown || "Unassigned";
    const isTopBreakdown = breakdownOrder.includes(breakdownLabel);
    if (spec.breakdownField) {
      const breakdownIndex = isTopBreakdown ? breakdownOrder.indexOf(breakdownLabel) : breakdownOrder.length;
      spec.metrics.forEach((metric, metricIndex) => {
        const seriesIndex = breakdownIndex * spec.metrics.length + metricIndex;
        const item = series[seriesIndex];
        if (!item) return;
        const value = metricValue(row, metric);
        point[item.key] = Number(point[item.key] ?? 0) + value;
      });
    } else {
      for (const item of series) point[item.key] = Number(point[item.key] ?? 0) + metricValue(row, item.metric);
    }
    points.set(row.x, point);
  }
  return { chartRows: [...points.values()], series };
}

type RendererProps = {
  spec: DashboardChartSpec;
  rows: Row[];
  chartRows: ChartPoint[];
  series: Series[];
  tooltipStyle: React.CSSProperties;
};

function DataTableRenderer({ spec, rows }: Pick<RendererProps, "spec" | "rows">) {
  return <div className="dashboard-chart-table-wrap"><table><thead><tr>
    <th>{xFieldLabel(spec.xField)}</th>
    {spec.breakdownField && <th>{breakdownLabels[spec.breakdownField]}</th>}
    {spec.metrics.map((metric) => <th key={metric}>{metricLabels[metric]}</th>)}
  </tr></thead><tbody>{rows.map((row, index) => <tr key={`${row.x}-${row.breakdown}-${index}`}>
    <td>{spec.xField === "period" ? formatPeriod(row.x) : row.x}</td>
    {spec.breakdownField && <td>{row.breakdown || "Unassigned"}</td>}
    {spec.metrics.map((metric) => <td key={metric}>{numberFormat.format(metricValue(row, metric))}</td>)}
  </tr>)}</tbody></table></div>;
}

function KpiRenderer({ spec, rows }: Pick<RendererProps, "spec" | "rows">) {
  return <div className="dashboard-kpi-grid">{spec.metrics.map((metric, index) => {
    const total = rows.reduce((sum, row) => sum + metricValue(row, metric), 0);
    return <article className="dashboard-kpi-card" key={metric}>
      <span className="dashboard-kpi-marker" style={{ background: chartColors[index % chartColors.length] }} />
      <p>{metricLabels[metric]}</p><strong>{numberFormat.format(total)}</strong>
      <small>Filtered total</small>
    </article>;
  })}</div>;
}

function LineRenderer({ chartRows, series, tooltipStyle }: Pick<RendererProps, "chartRows" | "series" | "tooltipStyle">) {
  return <ResponsiveContainer width="100%" height={300}><LineChart data={chartRows} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
    <CartesianGrid vertical={false} stroke="#e8e5de" strokeDasharray="3 5" />
    <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d5cc" }} tick={{ fill: "#777268", fontSize: 12 }} dy={8} minTickGap={16} />
    <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "#777268", fontSize: 12 }} tickFormatter={(value: number) => compactFormat.format(value)} />
    <Tooltip labelFormatter={(label) => String(label)} formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} cursor={{ stroke: "#c9c4b9", strokeDasharray: "3 3" }} />
    <Legend />
    {series.map((item) => <Line key={item.key} type="monotone" dataKey={item.key} name={item.label} stroke={item.color} strokeWidth={3} dot={{ r: 3, fill: "#fffefa", strokeWidth: 2 }} activeDot={{ r: 6, fill: item.color, stroke: "#fffefa", strokeWidth: 2 }} />)}
  </LineChart></ResponsiveContainer>;
}

function BarRenderer({ chartRows, series, tooltipStyle }: Pick<RendererProps, "chartRows" | "series" | "tooltipStyle">) {
  return <ResponsiveContainer width="100%" height={300}><BarChart data={chartRows} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
    <CartesianGrid vertical={false} stroke="#e8e5de" strokeDasharray="3 5" />
    <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d5cc" }} tick={{ fill: "#777268", fontSize: 12 }} dy={8} minTickGap={16} />
    <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "#777268", fontSize: 12 }} tickFormatter={(value: number) => compactFormat.format(value)} />
    <Tooltip labelFormatter={(label) => String(label)} formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} cursor={{ fill: "#f4f0e9" }} />
    <Legend />
    {series.map((item) => <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} radius={[4, 4, 0, 0]} maxBarSize={52} />)}
  </BarChart></ResponsiveContainer>;
}

function StackedBarRenderer({ chartRows, series, tooltipStyle }: Pick<RendererProps, "chartRows" | "series" | "tooltipStyle">) {
  return <ResponsiveContainer width="100%" height={300}><BarChart data={chartRows} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
    <CartesianGrid vertical={false} stroke="#e8e5de" strokeDasharray="3 5" />
    <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d5cc" }} tick={{ fill: "#777268", fontSize: 12 }} dy={8} minTickGap={16} />
    <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "#777268", fontSize: 12 }} tickFormatter={(value: number) => compactFormat.format(value)} />
    <Tooltip labelFormatter={(label) => String(label)} formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} cursor={{ fill: "#f4f0e9" }} />
    <Legend />
    {series.map((item) => <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} stackId="total" maxBarSize={58} />)}
  </BarChart></ResponsiveContainer>;
}

function GroupedBarRenderer({ chartRows, series, tooltipStyle }: Pick<RendererProps, "chartRows" | "series" | "tooltipStyle">) {
  return <ResponsiveContainer width="100%" height={300}><BarChart data={chartRows} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
    <CartesianGrid vertical={false} stroke="#e8e5de" strokeDasharray="3 5" />
    <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#d9d5cc" }} tick={{ fill: "#777268", fontSize: 12 }} dy={8} minTickGap={16} />
    <YAxis width={54} tickLine={false} axisLine={false} tick={{ fill: "#777268", fontSize: 12 }} tickFormatter={(value: number) => compactFormat.format(value)} />
    <Tooltip labelFormatter={(label) => String(label)} formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} cursor={{ fill: "#f4f0e9" }} />
    <Legend />
    {series.map((item) => <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} radius={[4, 4, 0, 0]} maxBarSize={40} />)}
  </BarChart></ResponsiveContainer>;
}

function PieRenderer({ spec, chartRows, tooltipStyle }: Pick<RendererProps, "spec" | "chartRows" | "tooltipStyle">) {
  const metric = spec.metrics[0];
  return <ResponsiveContainer width="100%" height={320}><PieChart>
    <Pie data={chartRows} dataKey={metric} nameKey="label" outerRadius={108} innerRadius={58} paddingAngle={2} label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(0)}%`}>
      {chartRows.map((row, index) => <Cell key={`${row.label}-${index}`} fill={chartColors[index % chartColors.length]} />)}
    </Pie>
    <Tooltip formatter={(value) => numberFormat.format(Number(value))} contentStyle={tooltipStyle} />
    <Legend verticalAlign="bottom" />
  </PieChart></ResponsiveContainer>;
}

function ChartRenderer(props: RendererProps) {
  const { spec, rows, chartRows, series, tooltipStyle } = props;
  if (spec.chartType === "kpi") return <><KpiRenderer spec={spec} rows={rows} /><details className="dashboard-chart-details"><summary>View chart data</summary><DataTableRenderer spec={spec} rows={rows} /></details></>;
  if (spec.chartType === "table") return <DataTableRenderer spec={spec} rows={rows} />;

  const description = `${spec.title}, ${spec.chartType.replace("_", " ")} chart of ${spec.metrics.map((metric) => metricLabels[metric]).join(", ")} by ${xFieldLabel(spec.xField).toLowerCase()}`;
  let visual: React.ReactNode;
  if (spec.chartType === "pie") visual = <PieRenderer spec={spec} chartRows={chartRows} tooltipStyle={tooltipStyle} />;
  else if (spec.chartType === "line") visual = <LineRenderer chartRows={chartRows} series={series} tooltipStyle={tooltipStyle} />;
  else if (spec.chartType === "stacked_bar") visual = <StackedBarRenderer chartRows={chartRows} series={series} tooltipStyle={tooltipStyle} />;
  else if (spec.chartType === "grouped_bar") visual = <GroupedBarRenderer chartRows={chartRows} series={series} tooltipStyle={tooltipStyle} />;
  else visual = <BarRenderer chartRows={chartRows} series={series} tooltipStyle={tooltipStyle} />;

  return <>
    <div className="dashboard-chart-visual" role="img" aria-label={description}>{visual}</div>
    <details className="dashboard-chart-details"><summary>View chart data</summary><DataTableRenderer spec={spec} rows={rows} /></details>
  </>;
}

export default function DashboardChart({ dashboardId, dataUrl }: { dashboardId?: string; dataUrl?: string }) {
  const endpoint = dataUrl || (dashboardId ? `/api/dashboards/${encodeURIComponent(dashboardId)}/data` : null);
  const { data, error, isLoading } = useSWR<DashboardResponse>(endpoint, fetcher, { revalidateOnFocus: true });

  if (isLoading) return <section className="chat-chart" aria-live="polite"><h2>Loading chart…</h2></section>;
  if (error) return <section className="chat-chart" role="alert"><h2>Chart data unavailable</h2><p>{error.message}</p></section>;
  if (!data) return null;

  const { spec, rows } = data;
  const { chartRows, series } = buildChartModel(spec, rows);
  const titleId = `dashboard-chart-${dashboardId || "report"}`;
  const tooltipStyle = { borderRadius: 10, border: "1px solid #ded9cf", boxShadow: "0 8px 24px #3025151a", padding: "10px 13px" };
  const metricNames = spec.metrics.map((metric) => metricLabels[metric]).join(", ");
  const breakdownName = spec.breakdownField ? ` · split by ${breakdownLabels[spec.breakdownField]}` : "";
  const chartSummary = spec.chartType === "kpi" ? metricNames : `${metricNames} by ${xFieldLabel(spec.xField).toLowerCase()}${breakdownName}`;
  const fetchedAt = new Date(data.fetchedAt);
  const fetchedAtLabel = Number.isNaN(fetchedAt.getTime()) ? "Fetch time unavailable" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(fetchedAt);

  return <section className="chat-chart" aria-labelledby={titleId}>
    <div className="chat-chart-heading">
      <div><h2 id={titleId}>{spec.title}</h2><p>{chartSummary}</p></div>
      <div className="dashboard-chart-meta">
        <span className={`dashboard-chart-source ${data.source === "demo" ? "is-demo" : "is-sample"}`}>{data.source === "demo" ? "Synthetic preview" : "BigQuery sample data"}</span>
        {Number.isNaN(fetchedAt.getTime()) ? <span className="dashboard-chart-fetched">Fetch time unavailable</span> : <time className="dashboard-chart-fetched" dateTime={data.fetchedAt}>Fetched {fetchedAtLabel}</time>}
      </div>
    </div>
    {rows.length === 0 ? <p className="dashboard-chart-empty">No matching data was returned for this chart.</p> : <ChartRenderer spec={spec} rows={rows} chartRows={chartRows} series={series} tooltipStyle={tooltipStyle} />}
  </section>;
}
