# infra

Everything needed to deploy the monorepo, one folder per target.

| Folder                                | Contents                                    | Status                             |
| ------------------------------------- | ------------------------------------------- | ---------------------------------- |
| [`compose/`](compose/README.md)       | A self-hosted server running Docker Compose | Ready                              |
| [`kubernetes/`](kubernetes/README.md) | A Kubernetes cluster                        | Ready <!-- setup:if kubernetes --> |
| [`aws/`](aws/README.md)               | AWS                                         | Not implemented                    |

The local development services are not here: they are in the `docker-compose.yml`
of <!-- setup:if api -->[the API](../apps/api/docker-compose.yml)<!-- setup:end --><!-- setup:if api&worker --> and of <!-- setup:end --><!-- setup:if worker -->[the worker](../apps/worker/docker-compose.yml)<!-- setup:end -->.

## What every target must provide

- A PostgreSQL database, passed to each app that uses it as `DATABASE_URL`, and
  its backups. A managed database has its own.
  <!-- setup:if redis -->
- A Redis that deletes nothing when it has no memory left
  (`maxmemory-policy noeviction`)<!-- setup:if events -->, with [the other settings that lose no message](../apps/api/README.md#when-redis-is-down)<!-- setup:end -->,
  passed to each app that uses it as `REDIS_URL`.
  <!-- setup:end -->
- The migrations of each app, run to completion before its new version starts, in
  any order. The apps never change the schema themselves.
- Time for the worker to finish its running jobs after SIGTERM. <!-- setup:if worker -->
- 30 seconds for the API [to stop](../apps/api/README.md#stop)<!-- setup:if web --> and for [the web app](../apps/web/README.md#container-image)<!-- setup:end --> after SIGTERM. <!-- setup:if api -->
- `GET /health/live` as the liveness check and `GET /health/ready` as the
  readiness check.<!-- setup:if heartbeat --> After a long stop the worker can take [a minute to be ready](../apps/worker/README.md#health).<!-- setup:end -->
  <!-- setup:if web -->
- The web app on one domain with the API, which it calls through `/api`. Its image
  sends that path to `api:3000`.
  <!-- setup:end -->
  <!-- setup:if api -->
- The address of the proxies in front of the API, as
  [`TRUST_PROXY`](../apps/api/README.md#behind-a-proxy).
- An OpenID Connect provider, and the
  [settings of it](../apps/api/README.md#authentication) in the API.
- HTTPS in front of <!-- setup:if web -->the web app and <!-- setup:end -->the API.
  <!-- setup:end -->
- No public access to PostgreSQL<!-- setup:if redis -->, to Redis<!-- setup:end --><!-- setup:if worker -->, or to the port of the worker, which only has the health checks<!-- setup:end -->.

## Images

Each app owns its `Dockerfile`, next to its code; the targets here build and run
them. The only image of a target is the one of the
[backups](compose/README.md#backups). The ones of the apps:

- [The API](../apps/api/README.md#container-image) <!-- setup:if api -->
- [The web app](../apps/web/README.md#container-image) <!-- setup:if web -->
- [The worker](../apps/worker/README.md#container-image) <!-- setup:if worker -->

CI builds and starts them in each pull request, with
[`check-images.sh`](../.github/scripts/check-images.sh), and
[each release publishes them](../README.md#releases). To add one, add its service
to `compose/compose.yml` and to `compose/compose.images.yml`<!-- setup:if kubernetes -->, and its manifests to `kubernetes/`<!-- setup:end -->.
