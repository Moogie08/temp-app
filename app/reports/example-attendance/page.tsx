import Link from "next/link";
import DashboardChart from "../../dashboard-chart";

export const metadata = {
  title: "Example: Website Sessions — PCC Data Playground",
};

export default function ExampleWebsiteSessionsReport() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-800">
        ← All reports
      </Link>

      <header className="mt-5">
        <h1 className="text-3xl font-bold tracking-tight">Example: Website Sessions</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          This report uses the shared chart and query flow. Website sessions are not visitor attendance counts. The connected BigQuery table is randomized sample data; local demo mode uses clearly labeled synthetic data.
        </p>
      </header>

      <DashboardChart dataUrl="/api/reports/example-attendance/data" />
    </main>
  );
}
