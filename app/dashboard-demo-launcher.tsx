"use client";

import { useState } from "react";
import DashboardChart from "./dashboard-chart";
import PublishReport from "./publish-report";

export default function DashboardDemoLauncher() {
  const [dashboardId, setDashboardId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function openDemo() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/dashboards/demo", { method: "POST", cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Enable PCC_DASHBOARD_DEMO_MODE=true in .env.local, then restart the dev server.");
      setDashboardId(body.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The demo chart could not be opened.");
    } finally {
      setLoading(false);
    }
  }

  return <section className="dashboard-demo-panel" aria-label="Dashboard preview">
    <div><strong>Preview chart components</strong><p>Uses clearly labeled synthetic data. It never reads PCC data.</p></div>
    <button type="button" onClick={() => void openDemo()} disabled={loading}>{loading ? "Loading preview…" : dashboardId ? "Refresh demo preview" : "Open demo preview"}</button>
    {message && <p className="dashboard-demo-message" role="status">{message}</p>}
    {dashboardId && <div key={dashboardId}><DashboardChart dashboardId={dashboardId} /><PublishReport dashboardId={dashboardId} charts={[{ dashboardId, question: "Sample chart" }]} /></div>}
  </section>;
}
