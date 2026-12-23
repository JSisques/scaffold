# infra

Everything needed to deploy the monorepo, one folder per target.

| Folder                                | Contents                                    | Status          |
| ------------------------------------- | ------------------------------------------- | --------------- |
| [`compose/`](compose/README.md)       | A self-hosted server running Docker Compose | Ready           |
| [`kubernetes/`](kubernetes/README.md) | A Kubernetes cluster                        | Not implemented |
| [`aws/`](aws/README.md)               | AWS                                         | Not implemented |

The local development database is not here: it is
[`apps/api/docker-compose.yml`](../apps/api/docker-compose.yml).

## What every target must provide

- A PostgreSQL database, passed to the API as `DATABASE_URL`.
- The migrations, run to completion before the new API version starts. The API
  never changes the schema itself.
- `GET /health/live` as the liveness check and `GET /health/ready` as the
  readiness check.
- **No public access to the API.** It has no authentication yet
  ([#37](https://github.com/JSisques/scaffold/issues/37)).

## Images

Each app owns its `Dockerfile`, next to its code; the targets here only build and
run them. For the API, see
[its README](../apps/api/README.md#container-images).
