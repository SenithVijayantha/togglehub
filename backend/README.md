# ToggleHub backend

Start PostgreSQL using the [root development instructions](../README.md#local-development). From `backend/`, copy `.env.example` to `.env`, set your local PostgreSQL credentials, and generate a random JWT secret. Keep the password in `DATABASE_URL` in sync with the root `POSTGRES_PASSWORD`. URL-encode special characters in the URL password.

```sh
npm ci
node -p "require('node:crypto').randomBytes(32).toString('base64url')"
npm run db:migrate
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection URL for the app and migrations |
| `JWT_SECRET` | Required secret of at least 32 characters. Use a random value |
| `JWT_EXPIRES_IN` | Access JWT lifetime. Defaults to `15m`, which is also the maximum. Accepts durations in seconds or minutes |
| `CORS_ORIGIN` | Exact browser origin allowed to make credentialed auth requests. Defaults to `http://localhost:5173` |
| `NODE_ENV` | Set to `production` to enforce HTTPS-only refresh cookies. Defaults to `development` |
| `LOCAL_HTTP_COOKIES` | The local Compose demo sets this to `true` to allow HTTP refresh cookies with a loopback HTTP frontend origin. Leave unset or false for HTTPS deployments |
| `PORT`, `LOG_LEVEL` | Default to `3000` and `info` |

## Swagger UI and Postman

Open [Swagger UI](http://localhost:3000/api/docs/) or download the [OpenAPI JSON](http://localhost:3000/api/openapi.json). Both URLs are public when enabled. Set `ENABLE_API_DOCS=true` or `false` and restart the backend to override the default. Development enables documentation by default. Production and test disable it.

1. Use an existing account or execute **Register a user** with your own account details.
2. Execute **Start a session** and copy the returned `accessToken`. Select **Authorize**, paste the token under `bearerAuth` without a `Bearer ` prefix, then select **Authorize** and **Close**.
3. Execute **Get the current user** to check authentication. Use IDs returned by your own project, environment, and flag requests when testing management operations. Inaccessible resources return 404.

Browsers set the `Origin` header and store and send the HttpOnly refresh cookie. Typing a different Origin or cookie value in Swagger UI cannot override browser behavior. For browser login, refresh, and logout, open the UI on the exact trusted origin configured by `CORS_ORIGIN`, for example through your development frontend's API proxy. With the default ports, the UI on port 3000 and the trusted frontend on port 5173 have different origins. Alternatively, log in with Postman and use the returned access token in Swagger UI. After refresh, replace the bearer token in **Authorize**.

In Postman, select **Import**, paste the OpenAPI JSON URL or choose the downloaded file, and import it as a collection. Set the collection's base URL to the absolute API URL, such as `http://localhost:3000/api/v1`. Keep Postman's cookie jar enabled and send the configured `Origin` on refresh and logout.

### Documenting a new endpoint

Add a path in the feature's `*.openapi.ts` file, relative to the `/api/v1` server. Give it a unique operation ID, import its request validators, and describe the controller's response envelope, middleware errors, and authorization. Use `managementRoute` for routes behind the shared management middleware. New modules register with `src/openapi/registry.ts` and are imported by `src/openapi/document.ts`. Check the generated JSON and exercise the operation in Swagger UI.

## Authentication API

All routes are under `/api/v1/auth`.

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /register` | JSON with `name`, `email`, and `password` | `201` with `{ "user": { ... } }` |
| `POST /login` | JSON with `email` and `password` | `200` with `{ "accessToken": "..." }` and a refresh cookie |
| `POST /refresh` | Refresh cookie and the configured `Origin` | `200` with a new access token and rotated cookie |
| `POST /logout` | Configured `Origin` and the current refresh cookie, if present | `204` and a cleared cookie |
| `GET /me` | `Authorization: Bearer <accessToken>` | `200` with `{ "user": { ... } }` |

Example registration request.

```json
{
  "name": "Taylor",
  "email": "taylor@example.com",
  "password": "example registration passphrase"
}
```

Registration and `/me` return the same public fields.

```json
{
  "user": {
    "id": "d2b01e44-f2de-4446-ba10-3a2fc533140b",
    "name": "Taylor",
    "email": "taylor@example.com",
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

Send login and refresh requests with `credentials: "include"` in the browser. Send the returned access token in the Bearer header on protected requests. Browser clients should keep access tokens in memory and coordinate refreshes so only one request uses a cookie at a time. CLI clients must send the configured `Origin` for refresh and logout.

## How sessions work

Routes handle request validation and HTTP responses. The service hashes passwords with Argon2id and issues HS256 access JWTs. The repository uses Drizzle to persist users and hashed refresh tokens. Reusable Bearer middleware checks the signature, algorithm, issuer, audience, token purpose, and time claims.

Each login starts a refresh family with a fixed seven-day lifetime. Rotation replaces the token in one database transaction. Reuse of a rotated token revokes the family, including its current token. Logout revokes the family immediately. An access token already issued to that family can remain valid until its own expiration.

Refresh cookies are host-only, `HttpOnly`, `SameSite=Lax`, and scoped to the auth routes. Production cookies require HTTPS. Deploy the browser and API on the same site so the browser can send the refresh cookie. Exact-origin checks protect refresh and logout independently of CORS.

Rate limits are per IP and stored in memory per process. Deployments behind trusted proxies or across multiple instances should enforce shared limits at the edge and configure Express proxy trust for the actual topology. Expired session rows can be removed after expiry. Keep rotated rows until then so the app can detect replay.

## Evaluate flags in Postman

Use the management API with your bearer token to create a project and a flag named `new-checkout` with key `new-checkout`. Projects start with Development, Staging, and Production environments. Enable the flag in Development with `PATCH /api/v1/flags/{flagId}/environments/{environmentId}` and body `{"enabled":true}`. Production starts disabled.

Issue a key for each environment with `POST /api/v1/projects/{projectId}/environments/{environmentId}/api-keys` and body `{"name":"Postman"}`. Save each response's one-time `key` value as a Postman secret.

1. Create a GET request to `{{baseUrl}}/api/v1/evaluate/new-checkout`, where `baseUrl` is the backend origin. In **Authorization**, choose **API Key**, set the key name to `X-API-Key`, and add it to the header. Use the Development secret. Expect `200` with `{"key":"new-checkout","enabled":true}`.
2. Switch only the secret to the Production key and send again. Expect `{"key":"new-checkout","enabled":false}`.
3. Send a GET request to `{{baseUrl}}/api/v1/evaluate` with the same header. For a project with just this flag, expect `{"flags":{"new-checkout":false}}`. Bulk evaluation returns the complete environment snapshot in one response without pagination.
4. Enable the Production configuration and repeat either GET to see the change. Revoke its key with a bearer-authenticated `DELETE /api/v1/api-keys/{apiKeyId}`. Subsequent evaluations with that key return `401`.

## Percentage rollouts

From `backend/`, run `npm run db:migrate` before deploying the updated backend. Existing configurations receive a 100% rollout and keep their current enabled state.

Use the owner's bearer token to send `PATCH /api/v1/flags/{flagId}/environments/{environmentId}` with `{"enabled":true,"rolloutPercentage":25}`. The response includes both fields under `configuration`. You can send either field alone. Percentages must be integers from 0 through 100. Turning off the master switch preserves the percentage for the next time the flag is enabled.

Pass a stable application subject identifier as an optional URL-encoded query parameter. It can identify a user, organization, or persistent anonymous visitor. Use an opaque identifier because request URLs can appear in upstream access logs. The value must contain a non-whitespace character and be at most 256 UTF-16 code units. Case and surrounding whitespace are significant.

| Request with the environment's `X-API-Key` | Example response for a matching subject |
| --- | --- |
| `GET /api/v1/evaluate/new-checkout?targetingKey=visitor-123` | `{"key":"new-checkout","enabled":true}` |
| `GET /api/v1/evaluate?targetingKey=visitor-123` | `{"flags":{"new-checkout":true,"dark-mode":false}}` |

Each flag hashes the JSON array of its immutable UUID and the exact targeting key with SHA-256. Its first four bytes, read as an unsigned big-endian integer and scaled to `[0, 100)`, determine the subject's bucket. The same flag and subject keep their bucket across environments, flag display-name changes, and percentage updates. Increasing the threshold retains everyone previously included.

| First applicable rule | Result | History reason |
| --- | --- | --- |
| Master switch off | false | `FLAG_DISABLED` |
| Rollout 0% | false | `ROLLOUT_EXCLUDED` |
| Rollout 100% | true | `FLAG_ENABLED` |
| Partial rollout, targeting key omitted | false | `MISSING_TARGETING_KEY` |
| Bucket strictly below the percentage | true | `ROLLOUT_MATCH` |
| Bucket at or above the percentage | false | `ROLLOUT_EXCLUDED` |

The percentage approximates the share of distinct subjects included. Request volume can differ because subjects send different numbers of requests. Evaluation history records the final boolean, decision reason, and configured percentage. Older events have a null percentage. Bucket assignments and raw targeting keys are excluded from history. Application endpoints still need their own authentication and authorization checks.

## Evaluation history

Successful evaluations attempt an awaited history write before the API responds. Each event captures the boolean returned, stable flag and environment keys, and references to the configuration and authenticated API key. A bulk read writes one event per flag in a single statement with one timestamp. An empty snapshot, a failed evaluation, and a management edit produce zero events. Repeated evaluations produce separate events. A bulk event means the server evaluated the flag for a snapshot; only the client knows whether it used the feature.

If the insert fails, the server logs a warning and returns the evaluated values. History is best-effort telemetry and may have gaps. A database stall can delay the response while the write is pending.

### Inspect history in Postman

1. Use the evaluation requests above to read `new-checkout` once while enabled and once while disabled. Then fetch the bulk snapshot.
2. Send `GET {{baseUrl}}/api/v1/projects/{{projectId}}/evaluations` with **Authorization → Bearer Token** and the project owner's access token. The response contains `data` and `pagination` with `page`, `limit`, filtered `total`, and `totalPages`. Both earlier values remain visible. Missing and inaccessible projects return 404.
3. In **Params**, set `flagId`, `environmentId`, and `result=false` to inspect disabled evaluations for one flag and environment. Add `from` (inclusive) and `to` (exclusive) for a time window, for example `2026-12-01T00:00:00Z` to `2026-12-02T00:00:00Z`. Use ISO timestamps with timezone information. The server combines all supplied filters.
4. Use `page=1&limit=20` and increment the page. Results are ordered by descending evaluation timestamp and then descending event ID. Pagination defaults to page 1 with 50 events and supports up to 100 per page. An empty page returns `data: []` with the filtered total.

History retains the captured keys and result when a related flag or environment changes. Names in responses reflect the current records. Deleting a flag clears its configuration reference, so its historical flag ID becomes null and that ID filter no longer matches. The environment ID remains available while either the configuration or API key still identifies it. Revoking an API key preserves its ID and name. Physical deletion clears its reference. Management blocks deletion of environments with dependencies and projects with history. A direct database deletion of the project cascades to its history.

History grows with evaluation traffic. Exact totals and deep offset pages can become expensive, and concurrent inserts can shift records between page requests. Future scaling options include cursor pagination, retention policies, partitioning, asynchronous processing with batched background writes, and aggregated tables for analytics.

## Tests

From `backend/`, run `npm test` to build and run the full suite. Set `AUTH_TEST_DATABASE_URL` in `backend/.env` or your shell to include the PostgreSQL integration tests. Run `npm run test:auth` or `npm run test:projects` to select one suite. Use a local or dedicated PostgreSQL server with a role that can create databases. Each suite creates a randomly named database, applies migrations, and drops that database at teardown. With no test URL, the PostgreSQL suites are skipped.
