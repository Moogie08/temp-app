"use client";

import useSWR from "swr";
import type { ReportChart } from "../../api/reports/[id]/data/route";
import ChartRenderer from "../../chart-renderer";

const fetcher = async (url: string): Promise<{ charts: ReportChart[] }> => {
  const response = await fetch(url, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
};

export default function ReportCharts({ reportId }: { reportId: string }) {
  const { data, error } = useSWR(`/api/reports/${reportId}/data`, fetcher, { revalidateOnFocus: false });

  if (error) return <section className="chat-chart" role="alert"><h2>Report unavailable</h2><p>The charts could not be loaded. Refresh the page to try again.</p></section>;
  if (!data) return <section className="chat-chart" aria-live="polite"><h2>Loading charts…</h2></section>;
  return data.charts.map(({ spec, data: chart }, index) => chart
    ? <ChartRenderer key={index} spec={spec} rows={chart.rows} source={chart.source} fetchedAt={chart.fetchedAt} />
    : <section key={index} className="chat-chart" role="alert"><h2>{spec.title}</h2><p>This chart’s data is unavailable right now.</p></section>);
}
