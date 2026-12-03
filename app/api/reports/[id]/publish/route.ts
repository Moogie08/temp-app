import { z } from "zod";
import { getCurrentUser } from "../../../../current-user";
import { getReadableReport, loadChartData, publishReport } from "../../../../report-db";
import { isCrossOrigin, json, signInRequired } from "../../responses";

export const runtime = "nodejs";

const bodySchema = z.object({ freeze: z.boolean() }).strict();

export async function POST(request: Request, { params }: RouteContext<"/api/reports/[id]/publish">) {
  if (isCrossOrigin(request)) return json({ error: "Please publish from this website." }, 403);
  const user = await getCurrentUser();
  if (!user) return signInRequired();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "The publish request could not be read. Please try again." }, 400);
  try {
    const report = await getReadableReport((await params).id);
    if (!report) return json({ error: "Report not found." }, 404);
    if (report.owner !== user.email) return json({ error: "Only the report’s owner can publish it." }, 403);
    await publishReport(user, report, body.data.freeze ? await Promise.all(report.chartSpecs.map(loadChartData)) : null);
    return json({ id: report.id });
  } catch (error) {
    console.error("Report could not be published", error);
    return json({ error: "The report was saved but could not be published. Please try again." }, 503);
  }
}
