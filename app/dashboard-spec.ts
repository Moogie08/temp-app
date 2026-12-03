import { z } from "zod";

export const APPROVED_METRICS = [
  "sessions",
  "engaged_sessions",
  "event_count",
  "key_events",
  "revenue",
  "transactions",
  "engagement_duration",
] as const;

export const CHART_TYPES = ["bar", "line", "pie", "kpi", "table", "stacked_bar", "grouped_bar"] as const;
export const DASHBOARD_FILTERS = ["month", "campaign", "channel", "source_medium", "source_platform", "device", "site"] as const;
export const DASHBOARD_BREAKDOWNS = ["campaign", "channel", "source_medium", "source_platform", "device"] as const;

export type DashboardMetric = (typeof APPROVED_METRICS)[number];
const METRIC_UNITS: Record<DashboardMetric, "count" | "currency" | "duration"> = {
  sessions: "count",
  engaged_sessions: "count",
  event_count: "count",
  key_events: "count",
  revenue: "currency",
  transactions: "count",
  engagement_duration: "duration",
};

const DashboardChartInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  chartType: z.enum(CHART_TYPES),
  // `metric` reads chart specs saved before multi-metric support was added.
  metric: z.enum(APPROVED_METRICS).optional(),
  metrics: z.array(z.enum(APPROVED_METRICS)).min(1).max(4).optional(),
  xField: z.enum(["period", "category"]),
  yField: z.literal("value"),
  breakdownField: z.enum(DASHBOARD_BREAKDOWNS).nullable().optional(),
  filters: z.array(z.object({
    field: z.enum(DASHBOARD_FILTERS),
    value: z.string().trim().min(1).max(100),
  }).strict()).max(5),
}).strict().superRefine((spec, context) => {
  const metrics = spec.metrics ?? (spec.metric ? [spec.metric] : []);
  if (!metrics.length) context.addIssue({ code: "custom", message: "Select at least one metric.", path: ["metrics"] });
  if (spec.metric && spec.metrics && !spec.metrics.includes(spec.metric)) context.addIssue({ code: "custom", message: "The legacy metric must be included in metrics.", path: ["metric"] });
  if (new Set(metrics).size !== metrics.length) context.addIssue({ code: "custom", message: "Metrics must be unique.", path: ["metrics"] });
  if (spec.chartType === "line" && spec.xField !== "period") context.addIssue({ code: "custom", message: "Line charts must use a period axis.", path: ["xField"] });
  if (spec.chartType === "pie" && spec.xField !== "category") context.addIssue({ code: "custom", message: "Pie charts must use a category axis.", path: ["xField"] });
  if (spec.chartType === "pie" && metrics.length > 1) context.addIssue({ code: "custom", message: "Pie charts support one metric.", path: ["metrics"] });
  if (spec.chartType === "stacked_bar" && metrics.length !== 1) context.addIssue({ code: "custom", message: "Stacked bars support one metric so segments remain comparable.", path: ["metrics"] });
  if (["bar", "line", "grouped_bar"].includes(spec.chartType) && new Set(metrics.map((metric) => METRIC_UNITS[metric])).size > 1) context.addIssue({ code: "custom", message: "Use metrics with matching units in the same chart.", path: ["metrics"] });
  if (["stacked_bar", "grouped_bar"].includes(spec.chartType) && !spec.breakdownField) context.addIssue({ code: "custom", message: "Choose a breakdown dimension for this chart.", path: ["breakdownField"] });
  if (spec.chartType === "kpi" && spec.breakdownField) context.addIssue({ code: "custom", message: "KPI cards do not use a breakdown dimension.", path: ["breakdownField"] });
  if (spec.chartType === "pie" && spec.breakdownField) context.addIssue({ code: "custom", message: "Pie charts use the category axis as their breakdown.", path: ["breakdownField"] });
  if (spec.xField === "category" && spec.breakdownField === "channel") context.addIssue({ code: "custom", message: "The channel cannot be both the x-axis and breakdown.", path: ["breakdownField"] });

  const filterFields = new Set<string>();
  spec.filters.forEach((filter, index) => {
    if (filterFields.has(filter.field)) context.addIssue({ code: "custom", message: "Use at most one filter for each field.", path: ["filters", index, "field"] });
    filterFields.add(filter.field);
    if (filter.field === "month" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(filter.value)) context.addIssue({ code: "custom", message: "Month filters must use YYYY-MM.", path: ["filters", index, "value"] });
    if (filter.field === "site" && !["polynesia.com", "polynesia.jp"].includes(filter.value.toLowerCase())) context.addIssue({ code: "custom", message: "Choose one approved site.", path: ["filters", index, "value"] });
  });
});

// Normalize older `{ metric }` specs to `{ metrics: [metric] }` on read/write.
export const DashboardChartSpecSchema = DashboardChartInputSchema.transform((spec) => ({
  title: spec.title,
  chartType: spec.chartType,
  metrics: spec.metrics ?? (spec.metric ? [spec.metric] : []),
  xField: spec.xField,
  yField: spec.yField,
  breakdownField: spec.breakdownField ?? null,
  filters: spec.filters,
}));

export type DashboardChartSpec = z.infer<typeof DashboardChartSpecSchema>;

export const DashboardIdSchema = z.string().uuid();
