import { z } from "zod";
import { getCurrentUser } from "../../current-user";
import { getDashboardSpec } from "../../dashboard-db";
import { DashboardIdSchema, type DashboardChartSpec } from "../../dashboard-spec";
import { saveReport } from "../../report-db";
import { isCrossOrigin, json, signInRequired } from "./responses";

export const runtime = "nodejs";

const bodySchema = z.object({
  title: z.string().trim().max(120),
  dashboardIds: z.array(DashboardIdSchema).min(1).max(12),
}).strict();

// Saves charts from chat as a new private report.
export async function POST(request: Request) {
  if (isCrossOrigin(request)) return json({ error: "Please publish from this website." }, 403);
  const user = await getCurrentUser();
  if (!user) return signInRequired();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "Choose 1 to 12 charts and a title of up to 120 characters." }, 400);
  try {
    const specs = await Promise.all(body.data.dashboardIds.map(getDashboardSpec));
    if (specs.includes(null)) return json({ error: "One of these charts is no longer available. Ask for it again, then publish." }, 404);
    const chartSpecs = specs as DashboardChartSpec[];
    return json({ id: await saveReport(user, body.data.title || chartSpecs[0].title, chartSpecs) }, 201);
  } catch (error) {
    console.error("Report could not be saved", error);
    return json({ error: "The report could not be saved. Please try again." }, 503);
  }
}
