# ToggleHub

ToggleHub is a full-stack feature flag management platform that enables developers to control application features without redeploying their applications.

The dashboard centralizes feature flag management across projects and environments. Applications evaluate flags through the REST API as features roll out.

## Features

- **Project Management** — Organize feature flags across independent projects.
- **Environment Management** — Maintain separate configurations for development, staging, and production.
- **Feature Flag Management** — Create, update, enable, and disable feature flags dynamically.
- **Percentage-Based Rollouts** — Gradually release features to a configurable percentage of users using deterministic hashing.
- **API Key Authentication** — Secure application integrations with environment-scoped API keys.
- **Feature Flag Evaluation** — Evaluate a single flag or retrieve an environment’s flag values in one request.
- **Evaluation History** — Track feature flag evaluation activity.
- **Secure Authentication** — Authenticate dashboard users with JWTs, refresh token rotation, and session revocation.
- **Management Dashboard** — Manage projects, environments, and feature flags through a responsive interface.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript |
| UI | Tailwind CSS, shadcn/ui |
| Server State | TanStack Query |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| Validation | Zod |
| Authentication | JWT, HTTP-only cookies |
| Infrastructure | Docker, Docker Compose |

## System Architecture

The management dashboard communicates with the backend through authenticated management APIs. External applications use environment-scoped API keys to evaluate feature flags. PostgreSQL stores users, projects, environments, flags, configurations, API keys, evaluation history, and authentication sessions.

## Technical Highlights

- **Deterministic percentage-based rollouts** — The evaluation engine hashes a stable targeting key into a rollout bucket. The same user receives a consistent result for a given flag configuration without storing individual assignments.
- **Environment-specific configurations** — Each flag has independent settings per environment, so developers can test a feature in development before gradually releasing it to production.
- **Secure session management** — Authentication uses short-lived JWT access tokens and rotating refresh tokens. The backend stores refresh token hashes and can revoke a session family when it detects token reuse.
- **Transactional data integrity** — Transactions, row-level locking, and database constraints keep project, environment, and flag configuration changes consistent.
- **Scoped API access** — Each API key evaluates flags in one project environment. Administrative operations require user authentication.

## Project Structure

- `frontend/` — Next.js management dashboard.
- `backend/` — Express REST API, evaluation engine, authentication, and database layer.

## Getting Started

### Run the full application

Install Docker Engine with Compose v2 or later, or Docker Desktop with Linux containers. Run commands from the repository root. The full stack needs no host Node installation.

1. Copy `.env.example` to `.env` (PowerShell users can run `Copy-Item .env.example .env`). Keep any existing settings.
2. Fill in **POSTGRES_PASSWORD** and **JWT_SECRET** with independent random values. Generate each with a password manager, `openssl rand -hex 32`, or `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Hex is URL-safe. The JWT secret must be at least 32 characters.
3. Start the stack and open [ToggleHub](http://localhost:5173) to register an account.

```sh
docker compose up --build -d
```

| Service | Default access | Responsibility |
| --- | --- | --- |
| postgres | Internal `postgres:5432` | PostgreSQL 16 stores data in a named volume and reports readiness via `pg_isready` |
| migrate | One-time job | Runs `npm run db:migrate` once PostgreSQL is healthy. Drizzle skips previously applied migrations |
| backend | [API health](http://localhost:3000/api/v1/health) | Runs compiled Express after migrations succeed |
| frontend | [Web app](http://localhost:5173) | Runs the standalone Next.js production server after the API is healthy |
| adminer | [Database UI](http://localhost:18080) | Optional database administration |

To include Adminer, run:

```sh
docker compose --profile tools up --build -d
```

Choose **PostgreSQL**, enter server **postgres**, and sign in using the root environment's `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`. The default user and database are both `togglehub`.

### Local development

Use Node.js 22.13+ in the 22.x line and npm for the host applications. Configure the root `.env` as above and start the development database and Adminer:

```sh
docker compose -p togglehub-dev -f compose.dev.yml up -d
```

PostgreSQL listens on `127.0.0.1:5432` and Adminer on `127.0.0.1:18080`. Copy `backend/.env.example` to `backend/.env`, fill in `JWT_SECRET`, and replace the example password in `DATABASE_URL` with the development database password. Use `127.0.0.1` and the published PostgreSQL port. Once PostgreSQL is healthy, run:

```sh
cd backend
npm ci
npm run db:migrate
npm run dev
```

In a second terminal, copy `frontend/.env.example` to `frontend/.env.local`, then run:

```sh
cd frontend
npm ci
npm run dev
```

Open [ToggleHub](http://localhost:5173). Each Compose project has its own network and named volume. Stop the other workflow first if its published ports are in use.

#### Reuse an existing development database

The previous `backend/compose.yaml` defaulted to project `togglehub` and volume `togglehub_postgres_data`. The new defaults are `togglehub-dev_dev_data` and `togglehub-app_postgres_data`.

To reuse old data, confirm the volume with `docker inspect togglehub-postgres-1 --format '{{range .Mounts}}{{.Name}} {{.Destination}}{{end}}'`. Back up the database and stop the old services (for the default names, `docker stop togglehub-adminer-1 togglehub-postgres-1`). Set `DEV_POSTGRES_VOLUME` in the root `.env` to the confirmed volume name and use its original database name, user, and password. Start the development stack and apply migrations. Only one PostgreSQL container may write to the volume at a time.

## Usage

1. Register an account and create a project in the dashboard.
2. Configure the project environments and create a feature flag.
3. Set the flag’s availability and rollout percentage in the target environment.
4. Generate an API key for that environment.
5. From your application, call `GET /api/v1/evaluate/{flagKey}` with the key in the `X-API-Key` header. For percentage rollouts, pass a stable user identifier in the `targetingKey` query parameter.
6. Use the response’s `enabled` value to choose whether to show the feature.

## API Documentation

The REST API covers authentication, projects, environments, feature flags, API keys, and evaluation. Local development enables interactive documentation by default. See [Swagger UI](http://localhost:3000/api/docs/), the [OpenAPI document](http://localhost:3000/api/openapi.json), or the [backend guide](backend/README.md).

## Networking and authentication

The backend and migration job connect to `postgres:5432` through Docker DNS. Compose derives their `DATABASE_URL` from the PostgreSQL settings. For credentials with URL-reserved characters, set the root `DATABASE_URL` explicitly with percent-encoded credentials and the same internal hostname. PostgreSQL receives the raw password.

Browser requests use `NEXT_PUBLIC_API_URL`, which defaults to `http://localhost:3000/api/v1` and is embedded during the frontend build. The frontend needs no internal API URL. The trusted `CORS_ORIGIN` defaults to `http://localhost:5173`. Changing `BACKEND_PORT` or `FRONTEND_PORT` updates the respective default URL. Rebuild the frontend after changing its public API URL.

The stack publishes only loopback ports. Production builds run with `LOCAL_HTTP_COOKIES=true` for the HTTP demo. This setting requires a loopback HTTP frontend origin. Refresh cookies remain host-only, HttpOnly, SameSite=Lax, and scoped to the auth routes. For HTTPS deployment, set `LOCAL_HTTP_COOKIES=false`, supply the exact HTTPS frontend origin and same-site public HTTPS API URL, rebuild, and terminate TLS at your deployment ingress.

## Operations and troubleshooting

```sh
docker compose ps -a
docker compose logs migrate
docker compose logs -f backend frontend
docker compose up --build -d
docker compose --profile tools down
docker compose -p togglehub-dev -f compose.dev.yml ps
docker compose -p togglehub-dev -f compose.dev.yml down
```

- A migration exit code of 0 is expected. On failure, check its logs and database credentials before retrying startup. PostgreSQL initialization variables apply only to an empty data directory. Rotate an existing database password in PostgreSQL before updating the environment.
- If refresh fails, check the browser origin, cookie settings, and embedded API URL. Use `localhost` consistently with the defaults.
- For port conflicts, stop the conflicting stack or change its host ports in the root `.env`. Update host development settings to match.
- Builds need registry access for images and npm packages, and access to Google Fonts for the existing Next.js font setup.
- **Data loss warning.** Normal `down` preserves named volumes. `down -v` and `docker volume rm` can permanently delete database data, including a reused development volume.

See the [backend guide](backend/README.md) for authentication, API examples, and database integration tests, and the [frontend guide](frontend/README.md) for browser session behavior.

## Future Improvements

- Client SDKs for popular programming languages.
- Attribute-based user targeting.
- Redis-based evaluation caching.
- Real-time feature flag updates.
- Team collaboration and role-based access control.
- Advanced evaluation analytics.
