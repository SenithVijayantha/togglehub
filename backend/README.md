# ToggleHub backend

From `backend/`, copy `.env.example` to `.env`, set your local PostgreSQL credentials, and generate a random JWT secret. Keep the password in `DATABASE_URL` in sync with `POSTGRES_PASSWORD` when using Compose. URL-encode special characters in the URL password.

```sh
npm ci
node -p "require('node:crypto').randomBytes(32).toString('base64url')"
docker compose up -d --wait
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
| `PORT`, `LOG_LEVEL` | Default to `3000` and `info` |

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

## Tests

Run `npm test` for the build and environment tests. To run the auth integration suite, set `AUTH_TEST_DATABASE_URL` in your shell and run `npm run test:auth`. Use a local or dedicated PostgreSQL server with a role that can create databases. The suite creates a randomly named database, applies migrations to it, and drops only that database at teardown. With no test URL, the integration suite is skipped.
