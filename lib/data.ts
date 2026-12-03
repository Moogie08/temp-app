import "server-only";

import { BigQuery } from "@google-cloud/bigquery";
import { createHash } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { DashboardChartSpecSchema, type DashboardChartSpec, type DashboardMetric } from "../app/dashboard-spec";
import { buildDashboardQuery } from "./query-builder";

export type DashboardDataRow = {
  x: string;
  breakdown: string | null;
  values: Partial<Record<DashboardMetric, number>>;
};

export type DashboardQueryResult = {
  rows: DashboardDataRow[];
  fetchedAt: string;
};

type QueryOptions = {
  enabled: boolean;
  demoMode: boolean;
  clientProject: string;
  project: string;
  dataset: string;
  table: string;
  location: string;
};

let bigQueryClient: BigQuery | undefined;

function queryOptions(): QueryOptions {
  const project = process.env.BIGQUERY_DATA_PROJECT_ID || "pcc-marketing-analytics-prod";
  const dataset = process.env.BIGQUERY_DATASET || "ai_playground";
  const table = process.env.BIGQUERY_TABLE || "fact_site_session_daily";
  for (const part of [project, dataset, table]) {
    if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error("BigQuery table configuration is invalid");
  }
  return {
    enabled: process.env.PCC_BIGQUERY_ENABLED === "true",
    demoMode: process.env.NODE_ENV === "development" && process.env.PCC_DASHBOARD_DEMO_MODE === "true",
    clientProject: process.env.BIGQUERY_PROJECT_ID || process.env.BIGQUERY_DATA_PROJECT_ID || "pcc-marketing-analytics-prod",
    project,
    dataset,
    table,
    location: process.env.BIGQUERY_LOCATION || "us-west3",
  };
}

function getBigQueryClient(project: string, location: string): BigQuery {
  bigQueryClient ??= new BigQuery({
    projectId: project,
    location,
  });
  return bigQueryClient;
}

function queryDemoRows(spec: DashboardChartSpec): DashboardDataRow[] {
  const periods = ["2026-01", "2026-02", "2026-03"];
  const categories = ["Paid Search", "Organic Social", "Referral"];
  const multipliers: Record<DashboardMetric, number> = { sessions: 6, engaged_sessions: 4, event_count: 24, key_events: 2, revenue: 28, transactions: 3, engagement_duration: 180 };
  const filterValues = new Map(spec.filters.map((filter) => [filter.field, filter.value.toLocaleLowerCase()]));
  const groupedRows = new Map<string, DashboardDataRow>();
  periods.forEach((period, periodIndex) => categories.forEach((category, categoryIndex) => {
    if (filterValues.has("channel") && filterValues.get("channel") !== category.toLocaleLowerCase()) return;
    const x = spec.xField === "period" ? period : category;
    const breakdown = spec.breakdownField ? category : null;
    const key = JSON.stringify([x, breakdown]);
    const row = groupedRows.get(key) ?? { x, breakdown, values: {} };
    for (const metric of spec.metrics) {
      row.values[metric] = (row.values[metric] ?? 0) + Math.round((100 + periodIndex * 17 + categoryIndex * 23) * multipliers[metric]);
    }
    groupedRows.set(key, row);
  }));
  return [...groupedRows.values()];
}

async function runQueryRows(spec: DashboardChartSpec, options: QueryOptions): Promise<DashboardDataRow[]> {
  if (!options.enabled) {
    if (options.demoMode) return queryDemoRows(spec);
    throw new Error("PCC_BIGQUERY_ENABLED is not configured");
  }

  const builtQuery = buildDashboardQuery(spec, options);
  const [rows] = await getBigQueryClient(options.clientProject, options.location).query({
    ...builtQuery,
    location: options.location,
    maximumBytesBilled: "100000000",
  });
  return rows.map((row) => ({
    x: String(row.x ?? ""),
    breakdown: row.breakdown === null || row.breakdown === undefined ? null : String(row.breakdown),
    values: Object.fromEntries(spec.metrics.map((metric) => [metric, Number(row[metric] ?? 0)])) as Partial<Record<DashboardMetric, number>>,
  })).filter((row) => row.x.length > 0 && Object.values(row.values).every(Number.isFinite));
}

async function cachedQueryRows(spec: DashboardChartSpec, options: QueryOptions): Promise<DashboardQueryResult> {
  "use cache";
  cacheLife("hours");
  const datasetId = options.enabled ? `${options.project}.${options.dataset}.${options.table}` : "synthetic-demo";
  const datasetHash = createHash("sha256").update(datasetId).digest("hex");
  const specHash = createHash("sha256").update(JSON.stringify(spec)).digest("hex");
  cacheTag(`dashboard-data:${datasetHash}:${specHash}`);
  const rows = await runQueryRows(spec, options);
  return { rows, fetchedAt: new Date().toISOString() };
}

export async function queryRows(input: DashboardChartSpec): Promise<DashboardQueryResult> {
  const spec = DashboardChartSpecSchema.parse(input);
  return cachedQueryRows(spec, queryOptions());
}
