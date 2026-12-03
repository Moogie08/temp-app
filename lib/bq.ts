import { BigQuery } from "@google-cloud/bigquery";
import { ExternalAccountClient } from "google-auth-library";
import { getVercelOidcToken } from "@vercel/oidc";

// One BigQuery client per server instance.
//
// Local and team development: the client uses Application Default Credentials.
// Run `gcloud auth application-default login --impersonate-service-account=...`
// (see db/README.md) and queries run as ai-playground-reader. No key file.
//
// Vercel production: when VERCEL is set, the client exchanges the deployment's
// OIDC token for short-lived credentials through GCP Workload Identity
// Federation and impersonates the same service account. See
// "Production on Vercel" in db/README.md for the GCP and Vercel setup.

const FEDERATION_ENV = [
  "GCP_PROJECT_NUMBER",
  "GCP_WORKLOAD_IDENTITY_POOL_ID",
  "GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID",
  "GCP_SERVICE_ACCOUNT_EMAIL",
] as const;

const globalStore = globalThis as typeof globalThis & { __pccBigQueryClient?: BigQuery };

function federatedAuthClient() {
  if (!process.env.VERCEL) return undefined;
  const missing = FEDERATION_ENV.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`BigQuery federation is not configured. Missing: ${missing.join(", ")}`);
  const env = process.env as unknown as Record<(typeof FEDERATION_ENV)[number], string>;
  const client = ExternalAccountClient.fromJSON({
    type: "external_account",
    audience: `//iam.googleapis.com/projects/${env.GCP_PROJECT_NUMBER}/locations/global/workloadIdentityPools/${env.GCP_WORKLOAD_IDENTITY_POOL_ID}/providers/${env.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID}`,
    subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
    token_url: "https://sts.googleapis.com/v1/token",
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${env.GCP_SERVICE_ACCOUNT_EMAIL}:generateAccessToken`,
    subject_token_supplier: { getSubjectToken: getVercelOidcToken },
  });
  if (!client) throw new Error("BigQuery federation client could not be created");
  return client;
}

export function bigQueryLocation(): string {
  return process.env.BIGQUERY_LOCATION || "us-west3";
}

export function getBigQueryClient(): BigQuery {
  if (!globalStore.__pccBigQueryClient) {
    const projectId = process.env.BIGQUERY_PROJECT_ID || process.env.BIGQUERY_DATA_PROJECT_ID || "pcc-marketing-analytics-prod";
    const authClient = federatedAuthClient();
    globalStore.__pccBigQueryClient = new BigQuery({ projectId, location: bigQueryLocation(), ...(authClient ? { authClient } : {}) });
  }
  return globalStore.__pccBigQueryClient;
}
