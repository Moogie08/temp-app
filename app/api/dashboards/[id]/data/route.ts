import { DashboardIdSchema, DashboardChartSpecSchema } from "../../../../dashboard-spec";
import { dashboardDataSource, getDashboardSpec } from "../../../../dashboard-db";
import { queryRows } from "@/lib/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0", Pragma: "no-cache" },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!DashboardIdSchema.safeParse(id).success) return json({ error: "Dashboard not found." }, 404);
  try {
    const spec = await getDashboardSpec(id);
    if (!spec) return json({ error: "Dashboard not found." }, 404);
    const validated = DashboardChartSpecSchema.parse(spec);
    const { rows, fetchedAt } = await queryRows(validated);
    if (validated.chartType === "pie" && (rows.some((row) => row.value < 0) || rows.every((row) => row.value === 0))) {
      return json({ error: "Pie charts need positive category values." }, 422);
    }
    return json({ spec: validated, rows, fetchedAt, source: dashboardDataSource() });
  } catch {
    console.error("Dashboard data request failed");
    return json({ error: "Chart data is unavailable. Check BigQuery access, the configured table and location, and the dashboard specs database." }, 503);
  }
}
