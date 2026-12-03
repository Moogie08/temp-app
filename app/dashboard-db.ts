import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { DashboardChartSpecSchema, type DashboardChartSpec } from "./dashboard-spec";
import { bigQueryLocation, getBigQueryClient } from "@/lib/bq";

type PoolStore = { dashboards?: Pool };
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

function dashboardSpecsInMemory(): boolean {
  return process.env.NODE_ENV === "development" && (!process.env.PCC_DASHBOARDS_DATABASE_URL || dashboardDemoModeEnabled());
}

function demoSpecs(): DemoStore {
  globalPools.__pccDashboardDemoSpecs ??= new Map();
  return globalPools.__pccDashboardDemoSpecs;
}

function getDashboardPool(): Pool {
  const connectionString = process.env.PCC_DASHBOARDS_DATABASE_URL;
  if (!connectionString) throw new Error("PCC_DASHBOARDS_DATABASE_URL is not configured");
  globalPools.__pccDashboardPools ??= {};
  globalPools.__pccDashboardPools.dashboards ??= new Pool({ connectionString, max: 4, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
  return globalPools.__pccDashboardPools.dashboards;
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
