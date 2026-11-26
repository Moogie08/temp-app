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

export const DASHBOARD_FILTERS = ["month", "campaign", "channel", "source_medium", "source_platform", "device", "site"] as const;

export const DashboardChartSpecSchema = z.object({
  title: z.string().trim().min(1).max(120),
  chartType: z.enum(["bar", "line", "pie"]),
  metric: z.enum(APPROVED_METRICS),
  xField: z.enum(["period", "category"]),
  yField: z.literal("value"),
  filters: z.array(z.object({
    field: z.enum(DASHBOARD_FILTERS),
    value: z.string().trim().min(1).max(100),
  }).strict()).max(5),
}).strict().superRefine((spec, context) => {
  if (spec.chartType === "line" && spec.xField !== "period") context.addIssue({ code: "custom", message: "Line charts must use a period axis.", path: ["xField"] });
  if (spec.chartType === "pie" && spec.xField !== "category") context.addIssue({ code: "custom", message: "Pie charts must use a category axis.", path: ["xField"] });
  const filterFields = new Set<string>();
  spec.filters.forEach((filter, index) => {
    if (filterFields.has(filter.field)) context.addIssue({ code: "custom", message: "Use at most one filter for each field.", path: ["filters", index, "field"] });
    filterFields.add(filter.field);
    if (filter.field === "month" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(filter.value)) context.addIssue({ code: "custom", message: "Month filters must use YYYY-MM.", path: ["filters", index, "value"] });
    if (filter.field === "site" && !["polynesia.com", "polynesia.jp"].includes(filter.value.toLowerCase())) context.addIssue({ code: "custom", message: "Choose one approved site.", path: ["filters", index, "value"] });
  });
});

export type DashboardChartSpec = z.infer<typeof DashboardChartSpecSchema>;

export const DashboardIdSchema = z.string().uuid();
