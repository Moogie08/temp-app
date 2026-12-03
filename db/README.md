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

Generated chart specs are stored separately in PostgreSQL. Apply
`migrations/001_dashboards.sql` and set `PCC_DASHBOARDS_DATABASE_URL` for
production chart persistence. In development, specs stay in memory when that
URL is not configured; restarting the dev server clears them. BigQuery supplies
chart rows but does not persist chart specs.

## Published reports

Apply `migrations/002_reports.sql` to the same database. The **Publish** button
under a chart in chat saves a private report, then publishes it at
`/reports/[id]` for everyone signed in. Each publish adds a `report_versions`
row, and the page shows the newest one. Frozen reports keep the numbers from the
moment of publishing; others query current data when opened.

Every read goes through `canRead` in `app/report-db.ts`. The signed-in person
comes from `getCurrentUser` in `app/current-user.ts`, which returns nobody in
production until real sign-in is connected there, so publishing is off on the
deployed site. In development you are `demo@localhost`; set a `pcc-dev-user`
cookie to test as someone else. Without a database URL, development reports stay
in memory and are cleared on restart.
