import { DashboardChartSpecSchema, type DashboardChartSpec, type DashboardMetric } from "../app/dashboard-spec";

export type BigQueryTable = {
  project: string;
  dataset: string;
  table: string;
};

export type BuiltDashboardQuery = {
  query: string;
  params: Record<string, string>;
};

const metricColumns: Record<DashboardMetric, string> = {
  sessions: "sessions",
  engaged_sessions: "engaged_sessions",
  event_count: "event_count",
  key_events: "key_events",
  revenue: "total_revenue",
  transactions: "transactions",
  engagement_duration: "user_engagement_duration",
};

const dimensionColumns = {
  campaign: "session_campaign_name",
  channel: "session_primary_channel_group",
  source_medium: "session_source_medium",
  source_platform: "session_source_platform",
  device: "device_category",
  site: "site",
} as const;

function validatedTableId(table: BigQueryTable): string {
  for (const part of [table.project, table.dataset, table.table]) {
    if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error("BigQuery table configuration is invalid");
  }
  return `\`${table.project}.${table.dataset}.${table.table}\``;
}

/** Build a BigQuery statement from an already selected table and validated chart spec. */
export function buildDashboardQuery(input: DashboardChartSpec, table: BigQueryTable): BuiltDashboardQuery {
  const spec = DashboardChartSpecSchema.parse(input);
  const tableId = validatedTableId(table);
  const groupColumn = spec.xField === "period" ? "date" : dimensionColumns.channel;
  const breakdownColumn = spec.breakdownField ? dimensionColumns[spec.breakdownField] : null;
  const metricPredicates = spec.metrics.map((metric) => `${metricColumns[metric]} IS NOT NULL`);
  const predicates = [`(${metricPredicates.join(" OR ")})`];
  const params: Record<string, string> = { site: "polynesia.com" };

  predicates.push("site = @site");
  const monthFilter = spec.filters.find((filter) => filter.field === "month");
  if (monthFilter) {
    predicates.push("FORMAT_DATE('%Y-%m', date) = @month");
    params.month = monthFilter.value;
  } else {
    predicates.push("date BETWEEN DATE_SUB(CURRENT_DATE(), INTERVAL 30 DAY) AND CURRENT_DATE()");
  }

  spec.filters.forEach((filter, index) => {
    if (filter.field === "month") return;
    const parameter = filter.field === "site" ? "site" : `filter_${index}`;
    if (filter.field !== "site") predicates.push(`${dimensionColumns[filter.field]} = @${parameter}`);
    params[parameter] = filter.field === "site" ? filter.value.toLowerCase() : filter.value;
  });

  const breakdownSelect = breakdownColumn ? `CAST(${breakdownColumn} AS STRING)` : "CAST(NULL AS STRING)";
  const metricSelects = spec.metrics.map((metric) => `SUM(${metricColumns[metric]}) AS ${metric}`).join(", ");
  const groupBy = breakdownColumn ? `${groupColumn}, ${breakdownColumn}` : groupColumn;
  const query = `SELECT CAST(${groupColumn} AS STRING) AS x, ${breakdownSelect} AS breakdown, ${metricSelects}
    FROM ${tableId}
    WHERE ${predicates.join(" AND ")}
    GROUP BY ${groupBy}
    ORDER BY ${groupColumn}${breakdownColumn ? `, ${breakdownColumn}` : ""}
    LIMIT 500`;

  return { query, params };
}
