import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { DASHBOARD_DATA_CACHE_TAG } from "@/lib/data";

export const runtime = "nodejs";

// Marks all cached chart rows stale, for example after the daily GA4 transfer.
// Call with `Authorization: Bearer <CRON_SECRET>`. Vercel Cron sends this header
// automatically when CRON_SECRET is set on the project. Without CRON_SECRET the
// route is disabled.

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function handle(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  revalidateTag(DASHBOARD_DATA_CACHE_TAG, "max");
  return Response.json({ revalidated: DASHBOARD_DATA_CACHE_TAG }, { headers: { "Cache-Control": "no-store" } });
}

export { handle as GET, handle as POST };
