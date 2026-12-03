import { getReadableReport, loadChartData, type ChartData } from "../../../../report-db";
import type { DashboardChartSpec } from "../../../../dashboard-spec";
import { json } from "../../responses";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type ReportChart = { spec: DashboardChartSpec; data: ChartData | null };

export async function GET(_request: Request, { params }: RouteContext<"/api/reports/[id]/data">) {
  try {
    const report = await getReadableReport((await params).id);
    if (!report) return json({ error: "Report not found." }, 404);
    const { chartSpecs, frozenRows } = report.latestVersion ?? { chartSpecs: report.chartSpecs, frozenRows: null };
    const charts: ReportChart[] = await Promise.all(chartSpecs.map(async (spec, index) => ({
      spec,
      // One chart failing to load shouldn't take down the rest of the report.
      data: frozenRows ? frozenRows[index] : await loadChartData(spec).catch((error) => {
        console.error("Report chart could not be loaded", error);
        return null;
      }),
    })));
    return json({ charts });
  } catch (error) {
    console.error("Report data request failed", error);
    return json({ error: "The report could not be loaded. Please try again." }, 503);
  }
}
