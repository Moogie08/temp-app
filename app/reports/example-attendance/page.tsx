import Link from "next/link";

export const metadata = {
  title: "Example: Weekly Attendance — PCC Data Playground",
};

// Sample data — in your own reports, replace with real data
// (imported from a JSON/CSV file, or fetched in a server component).
const rows = [
  { day: "Monday", visitors: 1842, luau: 412, notes: "" },
  { day: "Tuesday", visitors: 2105, luau: 489, notes: "" },
  { day: "Wednesday", visitors: 2340, luau: 530, notes: "Cruise ship day" },
  { day: "Thursday", visitors: 2018, luau: 465, notes: "" },
  { day: "Friday", visitors: 2610, luau: 602, notes: "" },
  { day: "Saturday", visitors: 3124, luau: 718, notes: "Peak day" },
];

const totalVisitors = rows.reduce((sum, r) => sum + r.visitors, 0);
const totalLuau = rows.reduce((sum, r) => sum + r.luau, 0);

export default function ExampleAttendanceReport() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <Link
        href="/"
        className="text-sm text-neutral-500 hover:text-neutral-800"
      >
        ← All reports
      </Link>

      <h1 className="mt-4 text-3xl font-bold tracking-tight">
        Weekly Attendance
      </h1>
      <p className="mt-2 text-sm text-neutral-500">
        Sample week (example data) · Prepared by the data analytics team
      </p>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Summary</h2>
        <p className="mt-3 text-neutral-700">
          The park welcomed {totalVisitors.toLocaleString()} visitors this
          week, with {totalLuau.toLocaleString()} luau attendees. Saturday was
          the peak day, and Wednesday saw a mid-week bump from a cruise ship
          arrival.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Daily breakdown</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-300 text-left">
                <th className="py-2 pr-4 font-semibold">Day</th>
                <th className="py-2 pr-4 text-right font-semibold">Visitors</th>
                <th className="py-2 pr-4 text-right font-semibold">Luau</th>
                <th className="py-2 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.day} className="border-b border-neutral-200">
                  <td className="py-2 pr-4">{row.day}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {row.visitors.toLocaleString()}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">
                    {row.luau.toLocaleString()}
                  </td>
                  <td className="py-2 text-neutral-600">{row.notes}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="py-2 pr-4">Total</td>
                <td className="py-2 pr-4 text-right tabular-nums">
                  {totalVisitors.toLocaleString()}
                </td>
                <td className="py-2 pr-4 text-right tabular-nums">
                  {totalLuau.toLocaleString()}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </main>
  );
}
