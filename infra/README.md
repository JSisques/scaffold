# infra

Everything needed to deploy the monorepo, one folder per target.

| Folder                                | Contents                                    | Status          |
| ------------------------------------- | ------------------------------------------- | --------------- |
| [`compose/`](compose/README.md)       | A self-hosted server running Docker Compose | Ready           |
| [`kubernetes/`](kubernetes/README.md) | A Kubernetes cluster                        | Not implemented |
| [`aws/`](aws/README.md)               | AWS                                         | Not implemented |

The local development services are not here: PostgreSQL and Redis are in
[`apps/api/docker-compose.yml`](../apps/api/docker-compose.yml).

## What every target must provide

- A PostgreSQL database, passed to the API as `DATABASE_URL`.
- A Redis with
  [the settings that lose no message](../apps/api/README.md#when-redis-is-down),
  passed to the API as `REDIS_URL`. The API also starts and answers while it is down.
- The migrations, run to completion before the new API version starts. The API
  never changes the schema itself.
- `GET /health/live` as the liveness check and `GET /health/ready` as the
  readiness check.
- The web app on one domain with the API, which it calls through `/api`. Its image
  sends that path to `api:3000`.
- The address of the proxies in front of the API, as
  [`TRUST_PROXY`](../apps/api/README.md#behind-a-proxy).
- **No public access to the API or the web app.** They have no authentication yet
  ([#37](https://github.com/JSisques/scaffold/issues/37)). Nor to PostgreSQL and
  Redis.

## Images

Each app owns its `Dockerfile`, next to its code; the targets here only build and
run them. See the ones of [the API](../apps/api/README.md#container-images) and of
[the web app](../apps/web/README.md#container-image).
