import Image from "next/image";
import { notFound } from "next/navigation";
import { getReadableReport } from "../../report-db";
import { DEFAULT_TIME_ZONE } from "../../request-context";
import ReportCharts from "./report-charts";

export const dynamic = "force-dynamic";

// Kept generic: a title here would need its own access check.
export const metadata = { title: "Report — PCC AI Data Assistant" };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: DEFAULT_TIME_ZONE });

export default async function ReportPage({ params }: PageProps<"/reports/[id]">) {
  const report = await getReadableReport((await params).id);
  if (!report) notFound();
  const version = report.latestVersion;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
      <Image src="/pcc-logo-transparent.png" alt="Polynesian Cultural Center" width={2048} height={716} className="-ml-4 h-auto w-44" priority />
      <h1 className="mt-8 text-3xl font-bold tracking-tight">{report.title}</h1>
      <p className="mt-2 text-sm text-neutral-600">
        {version ? `Published by ${version.publishedBy} on ${dateFormat.format(version.publishedAt)}. ${version.frozenRows ? "Numbers are frozen as of that date." : "Shows current data each time it’s opened."}` : "Private. Only you can see this report."}
      </p>
      <ReportCharts reportId={report.id} />
    </main>
  );
}
