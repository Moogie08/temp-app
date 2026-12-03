"use client";

import useSWR from "swr";
import ChartRenderer, { type ChartRow } from "./chart-renderer";
import type { DashboardChartSpec } from "./dashboard-spec";

type DashboardResponse = { spec: DashboardChartSpec; rows: ChartRow[]; fetchedAt: string; source: "demo" | "sample"; error?: string };

const fetcher = async (url: string): Promise<DashboardResponse> => {
  const response = await fetch(url, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Chart data could not be loaded.");
  return body as DashboardResponse;
};

export default function DashboardChart({ dashboardId, dataUrl }: { dashboardId?: string; dataUrl?: string }) {
  const endpoint = dataUrl || (dashboardId ? `/api/dashboards/${encodeURIComponent(dashboardId)}/data` : null);
  const { data, error, isLoading } = useSWR<DashboardResponse>(endpoint, fetcher, { revalidateOnFocus: true });

  if (isLoading) return <section className="chat-chart" aria-live="polite"><h2>Loading chart…</h2></section>;
  if (error) return <section className="chat-chart" role="alert"><h2>Chart data unavailable</h2><p>{error.message}</p></section>;
  if (!data) return null;

  return <ChartRenderer spec={data.spec} rows={data.rows} source={data.source} fetchedAt={data.fetchedAt} />;
}
