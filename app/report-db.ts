import { randomUUID } from "node:crypto";
import { z } from "zod";
import { queryRows, type DashboardDataRow } from "@/lib/data";
import { getCurrentUser, type User } from "./current-user";
import { dashboardDataSource, dashboardSpecsInMemory, getDashboardPool } from "./dashboard-db";
import { DashboardChartSpecSchema, DashboardIdSchema, type DashboardChartSpec } from "./dashboard-spec";

export type ChartData = { rows: DashboardDataRow[]; fetchedAt: string; source: "demo" | "sample" };
export type ReportVersion = { chartSpecs: DashboardChartSpec[]; frozenRows: ChartData[] | null; publishedBy: string; publishedAt: Date };
export type Report = {
  id: string;
  owner: string;
  title: string;
  visibility: "private" | "org";
  chartSpecs: DashboardChartSpec[];
  latestVersion: ReportVersion | null;
};

// Stored specs may predate multi-metric support; parsing normalizes them.
const ChartSpecListSchema = z.array(DashboardChartSpecSchema);

const globalReports = globalThis as typeof globalThis & { __pccReports?: Map<string, Report> };

function memoryReports(): Map<string, Report> {
  globalReports.__pccReports ??= new Map();
  return globalReports.__pccReports;
}

export function canRead(user: User | null, report: Pick<Report, "owner" | "visibility">): boolean {
  return user !== null && (report.visibility === "org" || report.owner === user.email);
}

async function getReport(id: string): Promise<Report | null> {
  if (dashboardSpecsInMemory()) return memoryReports().get(id) ?? null;
  const result = await getDashboardPool().query(
    `SELECT r.id, r.owner, r.title, r.visibility, r.chart_specs,
        v.chart_specs AS version_specs, v.frozen_rows, v.published_by, v.published_at
      FROM public.reports r
      LEFT JOIN LATERAL (
        SELECT * FROM public.report_versions WHERE report_id = r.id ORDER BY id DESC LIMIT 1
      ) v ON true
      WHERE r.id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    owner: row.owner,
    title: row.title,
    visibility: row.visibility,
    chartSpecs: ChartSpecListSchema.parse(row.chart_specs),
    latestVersion: row.published_at && { chartSpecs: ChartSpecListSchema.parse(row.version_specs), frozenRows: row.frozen_rows, publishedBy: row.published_by, publishedAt: row.published_at },
  };
}

// The only way to read a report. Missing and off-limits reports look the same, so
// a guessed link can't confirm that a private report exists.
export async function getReadableReport(id: string): Promise<Report | null> {
  const user = await getCurrentUser();
  if (!user || !DashboardIdSchema.safeParse(id).success) return null;
  const report = await getReport(id);
  return report && canRead(user, report) ? report : null;
}

export async function saveReport(user: User, title: string, chartSpecs: DashboardChartSpec[]): Promise<string> {
  if (dashboardSpecsInMemory()) {
    const id = randomUUID();
    memoryReports().set(id, { id, owner: user.email, title, visibility: "private", chartSpecs, latestVersion: null });
    return id;
  }
  const result = await getDashboardPool().query<{ id: string }>(
    "INSERT INTO public.reports (owner, title, chart_specs) VALUES ($1, $2, $3::jsonb) RETURNING id",
    [user.email, title, JSON.stringify(chartSpecs)],
  );
  return result.rows[0].id;
}

export async function publishReport(user: User, report: Report, frozenRows: ChartData[] | null): Promise<void> {
  if (dashboardSpecsInMemory()) {
    memoryReports().set(report.id, {
      ...report,
      visibility: "org",
      latestVersion: { chartSpecs: report.chartSpecs, frozenRows, publishedBy: user.email, publishedAt: new Date() },
    });
    return;
  }
  // One statement, so a report can't become visible without its version row.
  await getDashboardPool().query(
    `WITH published AS (UPDATE public.reports SET visibility = 'org' WHERE id = $1 RETURNING id)
      INSERT INTO public.report_versions (report_id, chart_specs, frozen_rows, published_by)
      SELECT id, $2::jsonb, $3::jsonb, $4 FROM published`,
    [report.id, JSON.stringify(report.chartSpecs), frozenRows && JSON.stringify(frozenRows), user.email],
  );
}

export async function loadChartData(spec: DashboardChartSpec): Promise<ChartData> {
  const { rows, fetchedAt } = await queryRows(spec);
  return { rows, fetchedAt, source: dashboardDataSource() };
}
