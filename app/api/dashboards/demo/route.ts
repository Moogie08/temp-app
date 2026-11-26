import { saveDashboardSpec } from "../../../dashboard-db";
import { DashboardChartSpecSchema } from "../../../dashboard-spec";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sampleSpec = {
  title: "Daily website sessions",
  chartType: "line",
  metric: "sessions",
  xField: "period",
  yField: "value",
  filters: [],
} as const;

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development" || process.env.PCC_DASHBOARD_DEMO_MODE !== "true") {
    return Response.json({ error: "Enable PCC_DASHBOARD_DEMO_MODE=true in .env.local, then restart the dev server." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Please use the demo from this website." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const spec = DashboardChartSpecSchema.parse(sampleSpec);
  const id = await saveDashboardSpec(spec);
  return Response.json({ id }, { headers: { "Cache-Control": "no-store" } });
}
