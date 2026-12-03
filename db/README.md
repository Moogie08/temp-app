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
guard and a 500-row result limit. Results are cached on the server for one
hour; see [Chart data caching](#chart-data-caching).

## Local authentication

Ask the service account owner to add your Google account to the developer
group that holds **Service Account Token Creator**
(`roles/iam.serviceAccountTokenCreator`) on
`ai-playground-reader@pcc-marketing-analytics-prod.iam.gserviceaccount.com`.
Granting the role to a group means adding or removing a developer is a group
membership change, not an IAM edit.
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

The impersonated login expires after about 12 hours; rerun the
`application-default login` command when queries start failing. A `403` on
`generateAccessToken` means your account isn't in the developer group yet.
Leave the `GCP_*` variables empty locally. `lib/bq.ts` only uses them when
`VERCEL` is set.

## Production on Vercel

Status: implemented in `lib/bq.ts`, not yet tested against a deployment.

On Vercel there is no gcloud login, so `lib/bq.ts` exchanges the deployment's
OIDC token for short-lived Google credentials through Workload Identity
Federation and impersonates `ai-playground-reader`. No key file is created.

1. Vercel: in Project Settings, enable OIDC Federation in Team issuer mode.
   Note the team slug and project name.
2. GCP: enable the IAM, Resource Manager, IAM Service Account Credentials, and
   Security Token Service APIs.
3. GCP: create a workload identity pool with an OIDC provider:
   - Issuer: `https://oidc.vercel.com/<TEAM_SLUG>`
   - Allowed audience: `https://vercel.com/<TEAM_SLUG>`
   - Attribute mapping: `google.subject = assertion.sub`
   - Attribute condition:
     `assertion.sub == "owner:<TEAM_SLUG>:project:<PROJECT>:environment:production"`
4. GCP: on `ai-playground-reader`, grant `roles/iam.workloadIdentityUser` to
   the pool principal with subject
   `owner:<TEAM_SLUG>:project:<PROJECT>:environment:production`. Preview
   deployments get no BigQuery access unless a second subject is added.
5. GCP: if the org policy `constraints/iam.workloadIdentityPoolProviders` is
   set, an admin must allow `https://oidc.vercel.com/<TEAM_SLUG>`.
6. Vercel: set these Production environment variables, then redeploy:
   `GCP_PROJECT_NUMBER`, `GCP_WORKLOAD_IDENTITY_POOL_ID`,
   `GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID`, `GCP_SERVICE_ACCOUNT_EMAIL`,
   `PCC_BIGQUERY_ENABLED=true`, and the `BIGQUERY_*` values.

The service account keeps its existing roles. When the app moves from
`ai_playground` to mart views, grant `roles/bigquery.dataViewer` on those views
only.

The OIDC token comes from `getVercelOidcToken()` in `@vercel/oidc`, which
reads it from the current function request and refreshes it when needed.

Reference: https://vercel.com/docs/oidc/gcp

## Chart data caching

`next.config.ts` enables `cacheComponents`. `lib/data.ts` caches each chart's
BigQuery result in a `"use cache"` function:

- Lifetime: the `hours` cache profile (`cacheLife("hours")`).
- Key: the validated chart spec and the query options (data source, project,
  dataset, table, location). Each entry is tagged `bq` plus a hash of the
  dataset and spec.
- Only rows are cached. Data endpoints run on every request, so access checks
  (for example, published reports) always run before cached rows are returned.
- Each response includes `fetchedAt`, shown on the chart as "Fetched <time>".
- BigQuery access goes through `getBigQueryClient()` in `lib/bq.ts`, so the
  same code uses gcloud impersonation locally and Workload Identity Federation
  on Vercel.

Caveat: `"use cache"` stores entries in memory. On Vercel each function
instance has its own memory, so cache hits are lower than with a shared cache,
and entries don't survive a deploy. If BigQuery query volume becomes a concern,
switch the directive to `"use cache: remote"`, which Vercel backs with a shared
cache.

To refresh every chart before the cache lifetime ends, for example after the
daily GA4 transfer, call `/api/cache/revalidate` with `Authorization: Bearer
<CRON_SECRET>`. Stale rows are served while the next request refreshes them.
The route returns 404 when `CRON_SECRET` isn't set. To schedule it, add a
Vercel Cron job for that path; Vercel sends the header automatically.

Route segment configs such as `runtime`, `dynamic`, and `revalidate` aren't
allowed with `cacheComponents`. Pages that read request data (cookies, params)
must do so inside `<Suspense>`.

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
