import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getReadableReport } from "../../report-db";
import { DEFAULT_TIME_ZONE } from "../../request-context";
import ReportCharts from "./report-charts";

// Kept generic: a title here would need its own access check.
export const metadata = { title: "Report — PCC AI Data Assistant" };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: DEFAULT_TIME_ZONE });

// With Cache Components, params and the signed-in user are request data, so
// they're read inside <Suspense> and the logo renders as the static shell.
export default function ReportPage({ params }: PageProps<"/reports/[id]">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
      <Image src="/pcc-logo-transparent.png" alt="Polynesian Cultural Center" width={2048} height={716} className="-ml-4 h-auto w-44" priority />
      <Suspense fallback={<p className="mt-8 text-sm text-neutral-600" aria-live="polite">Loading report…</p>}>
        <ReportContent params={params} />
      </Suspense>
    </main>
  );
}

async function ReportContent({ params }: Pick<PageProps<"/reports/[id]">, "params">) {
  const report = await getReadableReport((await params).id);
  if (!report) notFound();
  const version = report.latestVersion;

  return <>
    <h1 className="mt-8 text-3xl font-bold tracking-tight">{report.title}</h1>
    <p className="mt-2 text-sm text-neutral-600">
      {version ? `Published by ${version.publishedBy} on ${dateFormat.format(version.publishedAt)}. ${version.frozenRows ? "Numbers are frozen as of that date." : "Shows current data each time it’s opened."}` : "Private. Only you can see this report."}
    </p>
    <ReportCharts reportId={report.id} />
  </>;
}
