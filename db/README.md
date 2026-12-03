# Dashboard data connections

## BigQuery analytics source

The chart reader queries:

`pcc-marketing-analytics-prod.ai_playground.fact_site_session_daily`

The table is in `us-west3` and its description says the measures are randomized
sample data. Charts from it are labeled **BigQuery sample data**. Do not treat
these values as actual PCC performance.

Approved metrics:

| Chart metric | BigQuery field |
| --- | --- |
| `sessions` | `sessions` |
| `engaged_sessions` | `engaged_sessions` |
| `event_count` | `event_count` |
| `key_events` | `key_events` |
| `revenue` | `total_revenue` |
| `transactions` | `transactions` |
| `engagement_duration` | `user_engagement_duration` |

Time charts group by `date`; channel charts group by
`session_primary_channel_group`. Exact-match filters include campaign, channel,
source/medium, source platform, device category, and site. A month filter uses
`YYYY-MM`. Queries always filter by date, default to `polynesia.com`, and never
combine sites. Metric and filter fields come from fixed server allowlists;
filter values are query parameters. Queries have a 100 MB maximum-bytes-billed
guard and a 500-row result limit.

## Local authentication

Ask the service account owner to grant your Google account **Service Account
Token Creator** on
`ai-playground-reader@pcc-marketing-analytics-prod.iam.gserviceaccount.com`.
Then use the Google Cloud SDK to authenticate through impersonation. No key file
is issued or needed:

```sh
gcloud auth login
gcloud config set project pcc-marketing-analytics-prod
gcloud auth application-default login --impersonate-service-account=ai-playground-reader@pcc-marketing-analytics-prod.iam.gserviceaccount.com
```

Set `PCC_BIGQUERY_ENABLED=true` and the BigQuery values from `.env.example` in
`.env.local`, then restart the dev server. The impersonated account needs
`roles/bigquery.jobUser` on the query project and `roles/bigquery.dataViewer`
on `ai_playground`. Its access is intentionally restricted; do not broaden it
to `marketing_mart`.

`BIGQUERY_DATA_PROJECT_ID` identifies the source table. `BIGQUERY_PROJECT_ID`
selects the project where query jobs run; if it differs from the source project,
grant the job role on that project.

For local chart preview without BigQuery, set `PCC_DASHBOARD_DEMO_MODE=true`.
That synthetic preview is available only in development.

## Saved chart specs

Chart specs support `bar`, `line`, `pie`, `kpi`, `table`, `stacked_bar`, and
`grouped_bar`. They can select up to four metrics and an optional
`breakdownField` (`campaign`, `channel`, `source_medium`, `source_platform`, or
`device`). Stacked bars require one metric and a breakdown; grouped bars also
require a breakdown. Older saved specs using a single `metric` are normalized
to a one-item `metrics` array when read.

Generated chart specs are stored separately in PostgreSQL. Apply
`migrations/001_dashboards.sql` and set `PCC_DASHBOARDS_DATABASE_URL` for
production chart persistence. In development, specs stay in memory when that
URL is not configured; restarting the dev server clears them. BigQuery supplies
chart rows but does not persist chart specs.
