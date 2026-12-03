import { Pool } from "pg";
import { BigQuery } from "@google-cloud/bigquery";
import { randomUUID } from "node:crypto";
import { DashboardChartSpecSchema, type DashboardChartSpec } from "./dashboard-spec";

type PoolStore = { dashboards?: Pool; bigquery?: BigQuery };
type DemoStore = Map<string, DashboardChartSpec>;
const globalPools = globalThis as typeof globalThis & { __pccDashboardPools?: PoolStore; __pccDashboardDemoSpecs?: DemoStore };

export function dashboardDemoModeEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.PCC_DASHBOARD_DEMO_MODE === "true";
}

export function dashboardSampleDataEnabled(): boolean {
  return process.env.PCC_BIGQUERY_ENABLED === "true";
}

export function dashboardDataSource(): "demo" | "sample" {
  return dashboardSampleDataEnabled() ? "sample" : "demo";
}

export function dashboardSpecsInMemory(): boolean {
  return process.env.NODE_ENV === "development" && (!process.env.PCC_DASHBOARDS_DATABASE_URL || dashboardDemoModeEnabled());
}

function demoSpecs(): DemoStore {
  globalPools.__pccDashboardDemoSpecs ??= new Map();
  return globalPools.__pccDashboardDemoSpecs;
}

export function getDashboardPool(): Pool {
  const connectionString = process.env.PCC_DASHBOARDS_DATABASE_URL;
  if (!connectionString) throw new Error("PCC_DASHBOARDS_DATABASE_URL is not configured");
  globalPools.__pccDashboardPools ??= {};
  globalPools.__pccDashboardPools.dashboards ??= new Pool({ connectionString, max: 4, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
  return globalPools.__pccDashboardPools.dashboards;
}

function getBigQueryClient(): BigQuery {
  const projectId = process.env.BIGQUERY_PROJECT_ID || process.env.BIGQUERY_DATA_PROJECT_ID || "pcc-marketing-analytics-prod";
  globalPools.__pccDashboardPools ??= {};
  const options = { projectId, location: process.env.BIGQUERY_LOCATION || "us-west3" };
  globalPools.__pccDashboardPools.bigquery ??= new BigQuery(options);
  return globalPools.__pccDashboardPools.bigquery;
}

function dashboardTableId(): string {
  const project = process.env.BIGQUERY_DATA_PROJECT_ID || "pcc-marketing-analytics-prod";
  const dataset = process.env.BIGQUERY_DATASET || "ai_playground";
  const table = process.env.BIGQUERY_TABLE || "fact_site_session_daily";
  for (const part of [project, dataset, table]) {
    if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error("BigQuery table configuration is invalid");
  }
  return `\`${project}.${dataset}.${table}\``;
}

export async function saveDashboardSpec(spec: DashboardChartSpec): Promise<string> {
  const validated = DashboardChartSpecSchema.parse(spec);
  if (dashboardSpecsInMemory()) {
    const id = randomUUID();
    demoSpecs().set(id, validated);
    return id;
  }
  const result = await getDashboardPool().query<{ id: string }>(
    "INSERT INTO public.dashboards (title, spec) VALUES ($1, $2::jsonb) RETURNING id",
    [validated.title, JSON.stringify(validated)],
  );
  if (!result.rows[0]?.id) throw new Error("Dashboard insert returned no id");
  return result.rows[0].id;
}

export async function getDashboardSpec(id: string): Promise<DashboardChartSpec | null> {
  if (dashboardSpecsInMemory()) return demoSpecs().get(id) ?? null;
  const result = await getDashboardPool().query<{ spec: unknown }>(
    "SELECT spec FROM public.dashboards WHERE id = $1 LIMIT 1",
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;
  return DashboardChartSpecSchema.parse(typeof row.spec === "string" ? JSON.parse(row.spec) : row.spec);
}

export type DashboardDataRow = { x: string; value: number };

function queryDemoRows(spec: DashboardChartSpec): DashboardDataRow[] {
  const periods = ["2026-01", "2026-02", "2026-03"];
  const categories = ["Luau", "Cultural experiences", "Retail"];
  const multiplier: Record<DashboardChartSpec["metric"], number> = { sessions: 6, engaged_sessions: 4, event_count: 24, key_events: 2, revenue: 28, transactions: 3, engagement_duration: 180 };
  const filterValues = new Map(spec.filters.map((filter) => [filter.field, filter.value.toLocaleLowerCase()]));
  const groups = new Map<string, number>();

  periods.forEach((period, periodIndex) => categories.forEach((category, categoryIndex) => {
    if (filterValues.has("channel") && filterValues.get("channel") !== category.toLocaleLowerCase()) return;
    const x = spec.xField === "period" ? period : category;
    const value = Math.round((100 + periodIndex * 17 + categoryIndex * 23) * multiplier[spec.metric]);
    groups.set(x, (groups.get(x) ?? 0) + value);
  }));

  return [...groups].map(([x, value]) => ({ x, value }));
}

export async function queryDashboardRows(spec: DashboardChartSpec): Promise<DashboardDataRow[]> {
  const validated = DashboardChartSpecSchema.parse(spec);
  if (!dashboardSampleDataEnabled()) {
    if (dashboardDemoModeEnabled()) return queryDemoRows(validated);
    throw new Error("PCC_BIGQUERY_ENABLED is not configured");
  }

  const metricColumns: Record<DashboardChartSpec["metric"], string> = {
    sessions: "sessions",
    engaged_sessions: "engaged_sessions",
    event_count: "event_count",
    key_events: "key_events",
    revenue: "total_revenue",
    transactions: "transactions",
    engagement_duration: "user_engagement_duration",
  };
  const filterColumns = {
    campaign: "session_campaign_name",
    channel: "session_primary_channel_group",
    source_medium: "session_source_medium",
    source_platform: "session_source_platform",
    device: "device_category",
    site: "site",
  } as const;
  const groupColumn = validated.xField === "period" ? "date" : "session_primary_channel_group";
  const predicates = [`${metricColumns[validated.metric]} IS NOT NULL`];
  const params: Record<string, string> = { site: "polynesia.com" };
  const siteFilter = validated.filters.find((filter) => filter.field === "site");
  const monthFilter = validated.filters.find((filter) => filter.field === "month");
  predicates.push("site = @site");
  if (monthFilter) {
    predicates.push("FORMAT_DATE('%Y-%m', date) = @month");
    params.month = monthFilter.value;
  } else {
    predicates.push("date BETWEEN DATE_SUB(CURRENT_DATE(), INTERVAL 30 DAY) AND CURRENT_DATE()");
  }
  if (siteFilter) params.site = siteFilter.value.toLowerCase();
  validated.filters.forEach((filter, index) => {
    if (filter.field === "site" || filter.field === "month") return;
    const parameter = `filter_${index}`;
    predicates.push(`${filterColumns[filter.field]} = @${parameter}`);
    params[parameter] = filter.value;
  });
  const query = `SELECT CAST(${groupColumn} AS STRING) AS x, SUM(${metricColumns[validated.metric]}) AS value
    FROM ${dashboardTableId()}
    WHERE ${predicates.join(" AND ")}
    GROUP BY ${groupColumn}
    ORDER BY ${groupColumn}
    LIMIT 500`;
  const [rows] = await getBigQueryClient().query({
    query,
    params,
    location: process.env.BIGQUERY_LOCATION || "us-west3",
    maximumBytesBilled: "100000000",
  });
  return rows.map((row) => ({ x: String(row.x ?? ""), value: Number(row.value) }))
    .filter((row) => row.x.length > 0 && Number.isFinite(row.value));
}
