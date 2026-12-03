import { connection } from "next/server";
import { dashboardDataSource } from "../../../../dashboard-db";
import { DashboardChartSpecSchema } from "../../../../dashboard-spec";
import { queryRows } from "../../../../../lib/data";

const spec = DashboardChartSpecSchema.parse({
  title: "Daily website sessions",
  chartType: "line",
  metrics: ["sessions"],
  xField: "period",
  yField: "value",
  breakdownField: null,
  filters: [],
});

export async function GET() {
  await connection();
  try {
    const { rows, fetchedAt } = await queryRows(spec);
    return Response.json({ spec, rows, fetchedAt, source: dashboardDataSource() });
  } catch {
    return Response.json({ error: "Example chart data is unavailable. Enable demo mode or connect the configured data source." }, { status: 503 });
  }
}
