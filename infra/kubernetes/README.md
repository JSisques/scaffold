# Deploy to Kubernetes

Runs on a cluster that you already have: the migrations<!-- setup:if api -->, the API<!-- setup:end --><!-- setup:if worker -->, the worker<!-- setup:end --><!-- setup:if web -->, the web app<!-- setup:end -->. The manifests use [Kustomize](https://kustomize.io), which comes with
`kubectl`.

```text
base/               the apps and their migrations
components/         optional parts, which an overlay can add # setup:if jobs
overlays/local/     a local cluster, with the services that the apps need
overlays/example/   a real cluster, to copy and adapt
deploy.sh           runs the migrations of an overlay and then updates its apps
```

The services that the apps use, such as PostgreSQL, are outside the cluster, or
already in it: only the local overlay runs them. Their backups and HTTPS are yours too.

Run every command of this page from this folder. They use the current context of
`kubectl`: check it with `kubectl config current-context`.

## Try it on a local cluster

You need Docker, `kubectl` and [kind](https://kind.sigs.k8s.io), with
about 4 GB of memory for Docker.

1. Create the cluster, and build the images into it:

   ```sh
   kind create cluster
   apps=(
     api # setup:if api
     worker # setup:if worker
     web # setup:if web
   )
   for app in "${apps[@]}"; do
     docker build -f ../../apps/$app/Dockerfile -t scaffold-$app:local ../..
     kind load docker-image scaffold-$app:local
   done
   ```

2. Create the secret, with a password for the database:

   ```sh
   password=$(openssl rand -hex 16)
   kubectl create namespace scaffold
   secrets=(
     --from-literal=POSTGRES_PASSWORD="$password"
     --from-literal=DATABASE_URL="postgres://scaffold:$password@postgres:5432/scaffold"
     --from-literal=REDIS_URL=redis://redis:6379 # setup:if redis
     --from-literal=AUTH_CLIENT_SECRET=any # setup:if web
   )
   kubectl -n scaffold create secret generic scaffold "${secrets[@]}"
   ```

3. Start the services, and deploy:

   ```sh
   kubectl apply -k overlays/local/services
   kubectl -n scaffold rollout status statefulset/postgres
   kubectl -n scaffold rollout status deployment/redis # setup:if redis
   ./deploy.sh overlays/local
   ```

   <!-- setup:if api -->

4. Reach them, each command in a terminal of its own:

   ```sh
   kubectl -n scaffold port-forward deployment/api 3000 8090
   kubectl -n scaffold port-forward service/web 8080 # setup:if web
   ```

5. Check it<!-- setup:if web&notes&rest -->, and create a note<!-- setup:end -->:

   ```sh
   curl http://localhost:3000/health/ready
   # setup:if web&notes&rest
   TOKEN=$(curl -s http://localhost:8090/default/token -d grant_type=password \
     -d username=me -d password=any -d scope=openid -d client_id=me -d client_secret=any |
     tr -d '\n' | sed -E 's/.*"access_token" *: *"([^"]+)".*/\1/')
   curl http://localhost:8080/api/v1/notes -H "authorization: Bearer $TOKEN" \
     -H 'content-type: application/json' -d '{"title":"Hello","content":"First note"}'
   # setup:end
   ```

   Or open `http://localhost:8080`, and sign in with any user. <!-- setup:if web -->

   The [provider](../../apps/api/README.md#local-provider) **lets anyone sign in as
   anyone**: never use this overlay in a real cluster.
   <!-- setup:end -->

To try a change, build and load the images again with another tag instead of
`local`, set it in `newTag` of `overlays/local/kustomization.yaml` and run
`deploy.sh`. With the same tag, the cluster sees nothing new. `kind delete cluster` removes everything.

CI does this deployment in each pull request, with
[`check-kubernetes.sh`](../../.github/scripts/check-kubernetes.sh).

## Deploy to a real cluster

You need, all reachable from the cluster, a PostgreSQL<!-- setup:if redis -->, a Redis that deletes nothing when it has no memory left<!-- setup:end --><!-- setup:if events -->, with [the other settings that lose no message](../../apps/api/README.md#when-redis-is-down)<!-- setup:end --><!-- setup:if api -->, and a [provider](../compose/README.md#the-provider)<!-- setup:end -->. You also need the
[images of a release](../../README.md#releases).

1. Copy `overlays/example/`, for example to `overlays/production/`, and change in its
   `kustomization.yaml`:

   - `newName` of each image: the owner and the repository, in lowercase.
   - `newTag`: the version, without the `v`. It is in one place, the first one, and the
     others repeat it. The migrations use the image of their app.
     <!-- setup:if api -->
   - The `AUTH_*` of the provider.
   - `count`: how many copies of the API run, each with its own connections to
     PostgreSQL.<!-- setup:if web --> `web` has two, and accepts an entry like the one of `api`.<!-- setup:end -->
     <!-- setup:end -->
   - `namespace`, if you want another. The commands of this page use `scaffold`.

2. Create the namespace and its secret. **The passwords never go in the
   repository.** Write them in a file outside of it, one `NAME=value` for each line and
   without quotes, and delete it after:

   ```sh
   kubectl create namespace scaffold
   kubectl -n scaffold create secret generic scaffold --from-env-file=/path/to/the/file
   ```

   | Name                 | Required | Meaning                                                                                   |
   | -------------------- | -------- | ----------------------------------------------------------------------------------------- |
   | `DATABASE_URL`       | yes      | URL of PostgreSQL                                                                         |
   | `REDIS_URL`          | yes      | URL of Redis <!-- setup:if redis -->                                                      |
   | `AUTH_CLIENT_SECRET` | yes      | Secret of the client of the provider <!-- setup:if web -->                                |
   | `METRICS_TOKEN`      | no       | Turns on the [metrics](../../apps/api/README.md#metrics) of the API <!-- setup:if api --> |

   Without the URL of the database<!-- setup:if worker --> or of Redis<!-- setup:end -->, the deployment stops at the
   migrations.
   Without the secret of the client, the API does not start. <!-- setup:if web -->

3. If the packages of the images are private, as GitHub can create them, give the
   cluster a token that has `read:packages`:

   ```sh
   kubectl -n scaffold create secret docker-registry ghcr \
     --docker-server=ghcr.io --docker-username=<user> --docker-password=<token>
   kubectl -n scaffold patch serviceaccount default \
     -p '{"imagePullSecrets":[{"name":"ghcr"}]}'
   ```

4. Deploy:

   ```sh
   ./deploy.sh overlays/production
   ```

**Always deploy with `deploy.sh`**: `kubectl apply -k` alone would start the new version
without waiting for its migrations. Do not run two deployments at the same time.

To change the configuration, edit the overlay and deploy.
The other variables of [the API](../../apps/api/README.md#environment-variables) go next to the `AUTH_*`. <!-- setup:if api -->
The variables of [the worker](../../apps/worker/README.md#environment-variables) go in a `configMapGenerator` named `worker`. <!-- setup:if worker -->
After you change the secret, start the apps again:

```sh
kubectl -n scaffold rollout restart deployment api # setup:if api
kubectl -n scaffold rollout restart deployment worker # setup:if worker
```

## Who can reach it

**Nothing is open to the outside**: there is no `Ingress`, and every service is
`ClusterIP`. Everything here serves plain HTTP.

<!-- setup:if web -->

From your computer, use a tunnel. The users can only sign in at the address of
`AUTH_REDIRECT_URI`, which here is `http://localhost:8080/auth/callback`:

```sh
kubectl -n scaffold port-forward service/web 8080
```

<!-- setup:end -->

<!-- setup:if api -->

To open an app to others, put an `Ingress` or a `Gateway` with HTTPS in front of its
service<!-- setup:if web -->, such as `web`<!-- setup:end -->.

> **Any pod of the cluster can reach the API**, over HTTP<!-- setup:if grpc --> and [gRPC](../../apps/api/README.md#grpc)<!-- setup:end --><!-- setup:if worker -->, and the health checks of the worker<!-- setup:end -->.
> The API asks for an access token, but its health checks<!-- setup:if web --> and its session endpoints<!-- setup:end -->
> are public. If you share the cluster, limit it with a `NetworkPolicy`.

The API limits the requests of each address.

<!-- setup:if web -->

By default it sees the ones of the pods of `web`, so **all the users share the limit
of each one**. To count each user, add `TRUST_PROXY` next to the `AUTH_*`, with the
network of the pods of your cluster: the API then believes the address that they say,
and any pod can make one up. The web app also has to
[trust what you put in front of it](../compose/README.md#the-web-app), in its
`Caddyfile`.

<!-- setup:end -->

Each replica [has its own count](../../apps/api/README.md#with-several-replicas).

<!-- setup:end -->

<!-- setup:if jobs -->

## Add workers when jobs pile up

There is one worker, which runs one job of each queue at a time. If the jobs mostly wait
for something else, such as the database, first raise their
[`concurrency`](../../apps/worker/README.md#how-a-job-runs): it needs nothing more.

If that is not enough, `components/worker-autoscaling` adds a worker for every 10 jobs
that wait in Redis, from 1 to 10 workers, and removes them once the queue is empty, after
about 5 minutes. It uses [KEDA](https://keda.sh), which you install once in each cluster:

1. Install it:

   ```sh
   kubectl apply --server-side -f https://github.com/kedacore/keda/releases/download/v2.21.2/keda-2.21.2.yaml
   ```

2. Add to the secret where Redis is, because KEDA does not read `REDIS_URL`. It runs in
   another namespace, so a Redis of the cluster needs its full name. Without a password,
   leave it empty. These are the values of the local overlay:

   ```sh
   kubectl -n scaffold patch secret scaffold \
     -p '{"stringData":{"REDIS_ADDRESS":"redis.scaffold.svc.cluster.local:6379","REDIS_PASSWORD":""}}'
   ```

3. Add the component to the `kustomization.yaml` of your overlay, and deploy:

   ```yaml
   components:
     - ../../components/worker-autoscaling
   ```

Check that it reads Redis with `kubectl -n scaffold get scaledobject`: `READY` has to be
`True`. See how many workers it asks for with `kubectl -n scaffold get hpa`. To change the numbers,
to watch another queue or for a Redis with TLS (`enableTLS`), edit its
`scaled-object.yaml`; the [trigger](https://keda.sh/docs/latest/scalers/redis-lists/) has
the options.

- It removes workers that may be running a job, which then have one minute to finish it.
  If yours are longer, raise `terminationGracePeriodSeconds` in `base/worker.yaml`.
- It adds pods, not machines. The ones that do not fit stay `Pending`.
- To stop using it, run
  `kubectl -n scaffold delete scaledobject,triggerauthentication --all`, take it out of
  the overlay, and deploy. In another order, the workers that it added can stay.

<!-- setup:end -->

## Update

1. Make a backup of the database, to be able to go back.
2. Change `newTag` and run `./deploy.sh` with your overlay.

The new pods replace the old ones one by one, once they are ready, without losing
requests. Meanwhile **the previous version runs on the new database**, so a migration
must not remove what it still uses.

If a migration fails, the script shows its logs and stops: the previous version is
still running. The jobs that ran stay until the next deployment:

```sh
kubectl -n scaffold logs job/api-migrations # setup:if api
kubectl -n scaffold logs job/worker-migrations # setup:if worker
```

If the new version never becomes ready, the script fails after 10 minutes and the
previous one keeps answering. See why with `kubectl -n scaffold get pods` and
`kubectl -n scaffold logs deployment/<app>`.
The worker can take a minute to be ready after a [long stop](../../apps/worker/README.md#health). <!-- setup:if heartbeat -->

## Go back to an earlier version

Set the earlier version in `newTag` and run `./deploy.sh` with your overlay.

**It does not undo the migrations**: the earlier version runs on the database of the
newer one. First read the migrations in between. If the earlier version cannot work with
them, restore the backup, which loses what was written after it. Stop first what uses
the database; the deployment starts it again:

```sh
kubectl -n scaffold scale deployment api --replicas=0 # setup:if api
kubectl -n scaffold scale deployment worker --replicas=0 # setup:if worker
```

## Remove everything

```sh
kubectl delete namespace scaffold
```

It also deletes the secret and, in the local overlay, the database. What is outside of
the namespace, such as a PostgreSQL, keeps its data.

<!-- setup:if worker -->

## Add another worker

[`pnpm gen:worker`](../../apps/worker/README.md#add-a-context-or-a-worker) does not add
the new worker here. For `apps/example-worker`:

1. Copy `base/worker.yaml` to `base/example-worker.yaml`. Change the name `worker` to
   `example-worker`, the image to `scaffold-example-worker`, and the port to the one
   in its README. Add the file to `base/kustomization.yaml`.
2. In `base/migrations.yaml`, copy the job `worker-migrations` as
   `example-worker-migrations`, with the new image.
3. In the overlays, copy the entry of the image `scaffold-worker`.
4. Add `example-worker` to the `apps` list of `deploy.sh`, to the one of
   `.github/scripts/check-kubernetes.sh`, and to
   [the one that builds the images](#try-it-on-a-local-cluster).

<!-- setup:end -->

<!-- setup:if template -->

A new project runs `pnpm run setup` ([README](../../packages/setup/README.md)) for this.
The steps below are for a project that is already running.

## Deploy without one of the apps

Delete its file from `base/`, its line from `base/kustomization.yaml`, its job from
`base/migrations.yaml`, its entries in the overlays, and its name from the `apps` list of
`deploy.sh` and of `.github/scripts/check-kubernetes.sh`. If it is the API, move
`&version` to the first image that is left. If it is already deployed, delete it from the
cluster too, with `kubectl -n scaffold delete deployment,service <app>`.

If you do not use Kubernetes, delete this folder, `check-kubernetes.sh`, the `kubernetes`
job of `.github/workflows/ci.yml` and the mentions in the READMEs and in `AGENTS.md`.

<!-- setup:end -->
