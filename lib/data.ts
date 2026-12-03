import { unstable_cache } from "next/cache";
import { DashboardChartSpecSchema, type DashboardChartSpec } from "@/app/dashboard-spec";
import { dashboardDataSource, dashboardTableId, queryDashboardRows, type DashboardDataRow } from "@/app/dashboard-db";

// Server-side cache for chart rows. Only the query result is cached; the data
// endpoint still sends no-store headers and runs on every request, so access
// checks added later always run before cached rows are returned.
//
// unstable_cache is used instead of "use cache": on Vercel its entries go to
// the shared Data Cache and survive deploys, and it doesn't require the
// app-wide cacheComponents migration. See "Chart data caching" in db/README.md.

export const DASHBOARD_DATA_CACHE_TAG = "bq";
const CACHE_SECONDS = 60 * 60;

// Bump when the query builder changes what a spec returns, so results from the
// old query aren't served after a deploy.
const CACHE_KEY_VERSION = "chart-rows-v1";

export type DashboardRowsResult = { rows: DashboardDataRow[]; fetchedAt: string };

function sourceKey(): string {
  const source = dashboardDataSource();
  return source === "sample" ? `${source}:${dashboardTableId()}` : source;
}

const cachedQuery = unstable_cache(
  // sourceKey is an argument so it becomes part of the cache key: switching
  // between synthetic and BigQuery rows, or to another table, never reuses rows.
  async (_sourceKey: string, spec: DashboardChartSpec): Promise<DashboardRowsResult> => ({
    rows: await queryDashboardRows(spec),
    fetchedAt: new Date().toISOString(),
  }),
  [CACHE_KEY_VERSION],
  { revalidate: CACHE_SECONDS, tags: [DASHBOARD_DATA_CACHE_TAG] },
);

// The cache key is built from the arguments, so equivalent specs must
// serialize identically: validated field order, filters sorted by field, and
// the site value lowercased the same way the query builder applies it.
export function normalizeSpec(spec: DashboardChartSpec): DashboardChartSpec {
  const validated = DashboardChartSpecSchema.parse(spec);
  const filters = validated.filters
    .map((filter) => (filter.field === "site" ? { ...filter, value: filter.value.toLowerCase() } : filter))
    .sort((a, b) => a.field.localeCompare(b.field));
  return { ...validated, filters };
}

export function queryRows(spec: DashboardChartSpec): Promise<DashboardRowsResult> {
  return cachedQuery(sourceKey(), normalizeSpec(spec));
}
