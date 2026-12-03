"use client";

import { useState } from "react";

type Props = { dashboardId: string; charts: { dashboardId: string; question: string }[] };

async function post(url: string, body: unknown): Promise<{ id: string }> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export default function PublishReport({ dashboardId, charts }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState([dashboardId]);
  const [freeze, setFreeze] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Set once the private report is saved, so retrying a failed publish reuses it.
  const [reportId, setReportId] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  const [copied, setCopied] = useState(false);

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let id = reportId;
      if (!id) {
        const dashboardIds = charts.map(chart => chart.dashboardId).filter(chartId => selected.includes(chartId));
        id = (await post("/api/reports", { title, dashboardIds })).id;
        setReportId(id);
      }
      await post(`/api/reports/${id}/publish`, { freeze });
      setPublished(true);
    } catch (cause) {
      setError(cause instanceof Error && !(cause instanceof TypeError) && !(cause instanceof SyntaxError) ? cause.message : "Couldn’t connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (published) {
    const url = `${window.location.origin}/reports/${reportId}`;
    return <div className="publish-panel" role="status">
      <p><strong>Published.</strong> Anyone signed in at PCC can open this link:</p>
      <a href={url} target="_blank" rel="noreferrer">{url}</a>
      <div><button type="button" className="publish-button" onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true), () => undefined)}>{copied ? "Copied" : "Copy link"}</button></div>
    </div>;
  }

  if (!open) return <button type="button" className="publish-button" onClick={() => setOpen(true)}>Publish</button>;

  return <form className="publish-panel" onSubmit={event => void publish(event)}>
    <label className="publish-title">Report title<input autoFocus value={title} maxLength={120} disabled={busy || reportId !== null} placeholder="Leave blank to use the chart’s title" onChange={event => setTitle(event.target.value)} /></label>
    {charts.length > 1 && <fieldset disabled={busy || reportId !== null}>
      <legend>Charts to include</legend>
      {charts.map(chart => <label key={chart.dashboardId}><input type="checkbox" checked={selected.includes(chart.dashboardId)} onChange={event => setSelected(current => event.target.checked ? [...current, chart.dashboardId] : current.filter(id => id !== chart.dashboardId))} />{chart.question}</label>)}
    </fieldset>}
    <label><input type="checkbox" checked={freeze} disabled={busy} onChange={event => setFreeze(event.target.checked)} />Freeze today’s numbers. Otherwise the report always shows current data.</label>
    {error && <p className="publish-error" role="alert">{error}</p>}
    <div>
      <button type="submit" className="publish-button is-primary" disabled={busy || selected.length === 0}>{busy ? "Publishing…" : "Publish to PCC"}</button>
      <button type="button" className="publish-button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
    </div>
  </form>;
}
