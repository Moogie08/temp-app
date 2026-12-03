# PCC AI Data Assistant

A Next.js demo of a Polynesian Cultural Center data assistant, with a sign-in
screen, dashboard, conversational AI, live charts, and sample report pages.

## Demo and data notes

- The sign-in screen is a visual demo. It accepts any valid-looking email and
  non-empty password, does not send or save those credentials, and opens the
  dashboard. Microsoft sign-in and password reset are not connected.
- The preview remembers sign-in across page reloads in the current tab. “Keep
  me signed in” also remembers it across browser visits. Sign out clears both
  markers; passwords and email addresses are never stored.
- Chat sends the recent conversation to a live model through a server-only
  `/api/chat` endpoint. Answers can include Markdown or a live chart whose
  validated specification is saved in PostgreSQL.
- The assistant also answers general questions beyond PCC. Every request includes
  the current server date/time in the visitor's browser time zone (default:
  Pacific/Honolulu). Date and weekday answers do not depend on model training
  dates or the dates in sample reports. Live web browsing is not connected;
  current weather, news, or other changing external facts require a live source.
  Simple current-day, date, and time requests are answered directly from the
  clock, even when Gemini is unavailable or its quota is exhausted.
- Live chat uses Google Gemini and requires a valid server-side API key. If the
  account is not activated or its quota is exhausted, chat shows an explicit
  error and retry action instead of pretending a preset reply is AI-generated.
- No PCC database is connected by default. Live charts remain unavailable until
  the PostgreSQL dashboard table and approved analytics view are configured.
  To preview the chart UI locally without a database, follow the synthetic
  demo steps in [`db/README.md`](db/README.md).
- The sign-in screen is not authentication or access control. A Vercel
  deployment is publicly accessible unless deployment protection or real
  authentication is configured separately.
- Recent and saved questions are stored in the visitor's browser using
  `localStorage`. Conversation history stays in memory for the current chat and
  is sent with follow-ups (up to 12 recent exchanges / 24,000 characters).
  Starting a new chat or leaving the chat screen clears its conversation.
- Conversation requests are subject to Google's API logging/retention policies.
  No PCC private data source is connected.

## Run locally

Use Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001).

## Checks before deployment

```bash
npm run lint
npm run build
npm audit --omit=dev
```

The current production dependencies pass `npm audit --omit=dev`. A full audit
still reports the high-severity `braces` advisory through the development-only
Next.js ESLint plugin dependency chain. There is no compatible upstream fix at
the time of review; npm's suggested forced downgrade would replace the current
Next.js ESLint config with an older major version.

## Deploy to Vercel

Import this Git repository into Vercel and keep the repository root as the
project root. Vercel detects Next.js automatically; use `npm run build` as the
build command.

### Activate conversational AI and live dashboards

Add `GEMINI_API_KEY` to the Vercel project's **Production** environment variables
as a sensitive secret, then redeploy. Optionally set `GEMINI_MODEL`; it defaults
to `gemini-3.8-flash`. Requests go directly to Google and follow the Google
project's API quota and billing limits. No Vercel AI Gateway account is needed.
Gemini 3.8 Flash offers a free Standard API tier, subject to project quotas:
https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash
The model is prepared locally. The live Vercel model override remains unchanged
until the fake-workbook benchmark can complete and its accuracy is reviewed.
The latest request returned a daily free-tier limit of 20 for this project;
that allowance was exhausted. Daily request quotas reset at midnight Pacific.
After quota is available, rerun the benchmark, then set the production
`GEMINI_MODEL` to `gemini-3.8-flash` and redeploy if the results are suitable.
See https://ai.google.dev/gemini-api/docs/rate-limits.
For temporary model failures or slow responses, the server tries a second
Gemini model within the same overall timeout. `GEMINI_FALLBACK_MODEL` defaults
to `gemini-flash-lite-latest`; it does not bypass account quota limits.

Live charts need two connections:

- `PCC_DASHBOARDS_DATABASE_URL` is a PostgreSQL database that stores chart
  specs and published reports. Apply every file in [`db/migrations`](db/migrations)
  to it, in order.
- BigQuery supplies chart rows. Locally it uses gcloud impersonation of the
  `ai-playground-reader` service account; on Vercel it uses Workload Identity
  Federation (`lib/bq.ts`, not yet tested on a deployment). Both setups, the metric contract,
  and the `GCP_*` variables are documented in [`db/README.md`](db/README.md).

Set the variables as sensitive Vercel environment variables and redeploy. The
app validates generated chart specs with Zod and permits only the metric names
in `app/dashboard-spec.ts`; it never executes SQL returned by the model. Query
results are cached on the server for one hour (`lib/data.ts`) and each chart
shows when its data was fetched. The data endpoint itself is never cached, and
`/api/cache/revalidate` refreshes all cached rows on demand. See
[Chart data caching](db/README.md#chart-data-caching).
The demo sign-in is not real access control, so connect only data approved for
this public demo until authenticated access is added.

For local development, copy `.env.example` to `.env.local` and set
`GEMINI_API_KEY`. Keep credentials server-side;
never prefix them with `NEXT_PUBLIC_`, commit them, or paste them into chat.

The endpoint limits message lengths, conversation size, output tokens, and
request duration. Chart queries use fixed columns, approved metrics, and
parameterized filter values; generated code and HTML are not executed. The demo login is still not real authentication;
use real access control before opening paid or private data services widely.

Before using this as a PCC production service, connect real authentication and
an approved PCC data source, then review the data handling and access-control
requirements with the PCC team.

## Example report route

The example website-sessions report is at `/reports/example-attendance`. It
uses the shared query and chart flow, is a separate public sample route, and is
not protected by the demo sign-in screen. Its session counts do not represent
visitor attendance.

## Settings

Open the profile menu and choose **Settings**. The responsive sidebar has five
keyboard-accessible tabs: Account Profile, Security, Notifications, Appearance,
and Privacy & Data. State is owned by the dashboard in `app/page.tsx`; settings
types, storage parsing, and image preparation live in `app/settings-state.ts`.

- **Account Profile:** edit name, email, bio, and image, then choose Save profile.
  Profile changes update the account header. Images accept PNG/JPG/WebP up to
  5 MB and are cropped locally to a 256px square. Unsaved drafts survive tab
  switches but are discarded when leaving Settings.
- **Security:** the password form validates required fields, 12–128 characters,
  different/matching passwords, visibility toggles, and simulated loading/success.
  Password values stay in component memory, are cleared on success or leaving
  the Security tab, and are never logged, persisted, exported, or sent to an API.
  The 2FA toggle is explicitly a preview; no authenticator is enrolled. The
  sessions list shows this browser's demo session, with working local sign-out.
- **Notifications:** email, push, and marketing preferences save automatically.
  Notification delivery is not connected.
- **Appearance:** light/dark theme and comfortable/compact spacing apply to the
  signed-in dashboard; the default appearance remains the original light theme.
- **Privacy & Data:** visibility is a preference only; no public profile is
  published. Export downloads a JSON snapshot of saved settings and local
  recent/saved chat lists, excluding passwords and API keys. The deletion dialog
  requires typing DELETE and removes only this browser's app settings, chat
  lists, and demo sign-in before returning to the login screen.

Settings are stored under `pcc-settings-v1` in localStorage on this browser and
are shared by demo sign-ins using the same browser profile. Storage failures
show feedback; changes still apply for the current visit. There is no server
account or cross-device sync. Real password updates, 2FA, notification delivery,
public profiles, remote session management, and account deletion require an
authenticated backend. No new API endpoints or environment variables are used.
