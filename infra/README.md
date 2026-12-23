# infra

Everything needed to deploy the monorepo, one folder per target.

| Folder                                | Contents                                    | Status          |
| ------------------------------------- | ------------------------------------------- | --------------- |
| [`docker/`](docker/api.Dockerfile)    | The API image, shared by every target       | Ready           |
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

`docker/api.Dockerfile` has two targets, both running as a non-root user. Build
them from the repository root:

```sh
docker build -f infra/docker/api.Dockerfile --target api -t scaffold-api .
docker build -f infra/docker/api.Dockerfile --target migrate -t scaffold-migrate .
```

`api` holds the compiled app and its production dependencies. `migrate` applies
the pending migrations and exits; it is much larger because it keeps the
development dependencies, where the MikroORM CLI lives.
