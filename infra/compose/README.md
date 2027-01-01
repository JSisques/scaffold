# Deploy with Docker Compose

Runs on one server: PostgreSQL, its backups<!-- setup:if redis -->, Redis<!-- setup:end -->, the migrations<!-- setup:if api -->, the API<!-- setup:end --><!-- setup:if worker -->, the worker<!-- setup:end --><!-- setup:if web -->, the web app<!-- setup:end -->. The images are the ones that [each release publishes](../../README.md#releases),
or are built on that server.

## Deploy

You need Docker with Compose 2.24 or later<!-- setup:if api --> and an [OpenID Connect provider](#the-provider)<!-- setup:end -->. To build the images, also Git.

1. On the server, go to the folder of the deployment. Run there every command of
   this page. The folder depends on the images:

   - **Published:** a new folder. Download into it the files of the version. If the
     repository is private, copy them from a checkout.

     ```sh
     for file in compose.yml compose.images.yml; do
       curl -fsSLO "https://raw.githubusercontent.com/<owner>/<repository>/v1.2.0/infra/compose/$file"
     done
     ```

   - **Built on the server:** `infra/compose`, in a clone of the repository.

   To change a server from one to the other, copy its `.env` instead of writing it
   again: the database keeps its password.

2. Create `.env` with the database password. Git ignores the file.

   ```sh
   (umask 077 && echo "POSTGRES_PASSWORD=$(openssl rand -hex 32)" > .env)
   ```

   Run it once: PostgreSQL only reads the password when it creates the database,
   so changing the file later locks the apps out. The password is part of a URL;
   if you choose your own, use only letters and digits.

   <!-- setup:if api -->

3. [Register the app in your provider](#the-provider), and add its settings to
   the same file.
   <!-- setup:end -->

4. Only for the published images, add to `.env` which ones, with the owner and the
   repository in lowercase:

   ```sh
   COMPOSE_FILE=compose.yml:compose.images.yml
   IMAGE_PREFIX=ghcr.io/<owner>/<repository>
   IMAGE_VERSION=1.2.0
   ```

   `IMAGE_VERSION` can also be the full hash of the commit of a release. If the
   packages are private, as GitHub can create them, first run
   `docker login ghcr.io` with a token that has `read:packages`.

5. Start everything:

   ```sh
   docker compose up -d --wait           # the published images
   docker compose up -d --wait --build   # built on the server
   ```

   <!-- setup:if api -->

6. Check it:

   ```sh
   curl http://localhost:3000/health/ready
   curl http://localhost:8080/api/health/ready   # through the web app # setup:if web
   ```

   <!-- setup:end -->

<!-- setup:if worker -->

`--wait` also waits for the worker, which has no published port.

<!-- setup:end -->

<!-- setup:if heartbeat -->

After a stop of more than 5 minutes, the worker is ready once it
[stores a heartbeat again](../../apps/worker/README.md#health), up to a minute
later.

<!-- setup:end -->

`--wait` fails too if the [first backup](#backups) fails or takes more than about two
minutes, or if its copy outside the server fails, although the apps are running.

If a migration fails, its app does not start. See why with:

```sh
docker compose logs migrate # setup:if api
docker compose logs worker-migrate # setup:if worker
```

<!-- setup:if api -->

## The provider

The app stores no users or passwords: they come from your provider, which has to
serve HTTPS. In it, create:

- A confidential client for the web app, with the authorization code flow with PKCE, refresh tokens, and as redirect URI the address of the web app followed by `/auth/callback`. <!-- setup:if web -->
- An API, or audience, whose access tokens are JWT and carry the
  [permissions](../../apps/api/README.md#permissions).

Then add to `.env`:

```sh
AUTH_ISSUER=https://your-provider.example
AUTH_AUDIENCE=scaffold-api
# setup:if web
AUTH_CLIENT_ID=your-client
AUTH_CLIENT_SECRET=your-secret
AUTH_REDIRECT_URI=https://app.example/auth/callback
# setup:end
```

<!-- setup:if web -->

The users can only use the web app at the address of `AUTH_REDIRECT_URI`. With the
[SSH tunnel](#reach-the-apps), it is `http://localhost:8080/auth/callback`.

<!-- setup:end -->

The optional <!-- setup:if web -->`AUTH_SCOPE`, <!-- setup:end -->`AUTH_PERMISSIONS_CLAIM` and `AUTH_TENANT_CLAIM`
depend on the provider: see
[the claims](../../apps/api/README.md#claims).

<!-- setup:end -->

<!-- setup:if api -->

## Reach the apps

What is published serves plain HTTP, which would send tokens in the clear, so it
only listens on the server's `127.0.0.1`. Not published at all: PostgreSQL<!-- setup:if redis -->, Redis<!-- setup:end --><!-- setup:if worker -->, the worker<!-- setup:end --><!-- setup:if grpc --> and the [gRPC port](../../apps/api/README.md#grpc) of the API<!-- setup:end -->.

<!-- setup:if grpc -->

gRPC listens on `50051` only on the networks of Compose, and nothing calls it yet.
`GRPC_REFLECTION=true` in `.env` turns on its reflection.

<!-- setup:end -->

To open it to other computers, put a proxy with HTTPS in front<!-- setup:if web --> of `web`<!-- setup:end -->. To
try them from your computer, open an SSH tunnel:

```sh
ssh -L 3000:localhost:3000 user@server
```

The API is on port 3000.
For the web app, add `-L 8080:localhost:8080` to that command, and open `http://localhost:8080`. <!-- setup:if web -->

The API limits the requests of each IP address.
The web app tells it the address of its client. <!-- setup:if web -->

Everyone who comes through `127.0.0.1`, as with the tunnel, has the same one, so
**they share one limit**. To change it, set `RATE_LIMIT`, in requests per minute,
in `.env` and run the `up` command again.

<!-- setup:end -->

<!-- setup:if web -->

## The web app

[Its server](../../apps/web/README.md#container-image) answers the files and
sends `/api` to the API. The API believes the client address that comes from
`web` and from nobody else, so `web` has a fixed address, `10.213.90.2`. If that
network is already in use on your server, change it in `compose.yml` in every
place it appears: `TRUST_PROXY`, `ipv4_address` and the whole `proxy`
network.

If you put another proxy in front, for HTTPS, tell the web app to trust it, or
the API gets the address of that proxy. One on this same server comes from
`10.213.90.1`. In the first block of `apps/web/Caddyfile`, add:

```caddyfile
servers {
	trusted_proxies static 10.213.90.1
	trusted_proxies_strict
}
```

With the published images, make this change in your repository: the file is inside
the image, so it arrives with the next release.

<!-- setup:if template -->

A new project runs `pnpm run setup` ([README](../../packages/setup/README.md)) for this.
The steps below are for a project that is already running.

To deploy without the web app, delete from `compose.yml` the `web` service, the
`proxy` network, and `TRUST_PROXY` and `networks` of `api`, and from
`compose.images.yml` the `web` service. If you do it in the repository, delete
also the check of port 8080 from `.github/scripts/check-images.sh`. Then run the `up` command with
`--remove-orphans`.

<!-- setup:end -->

<!-- setup:end -->

<!-- setup:if api -->

## Metrics

They are off. To turn them on, add a token to `.env` and start the
API again:

```sh
echo "METRICS_TOKEN=$(openssl rand -hex 32)" >> .env
docker compose up -d --wait
```

`GET /metrics` then answers to that bearer token, also only on the server's
`127.0.0.1`. See [the metrics of the API](../../apps/api/README.md#metrics).

<!-- setup:end -->

## Traces

They are off. To turn them on, add to `.env` the URL of an
OpenTelemetry collector that the apps can reach, and run the `up` command again:

```sh
OTEL_EXPORTER_OTLP_ENDPOINT=https://collector.example:4318
```

If it needs a credential, also add `OTEL_EXPORTER_OTLP_HEADERS` to the
`environment` of <!-- setup:if api -->`api`<!-- setup:end --><!-- setup:if api&worker --> and of <!-- setup:end --><!-- setup:if worker -->`worker`<!-- setup:end -->.
See <!-- setup:if api -->[the traces of the API](../../apps/api/README.md#traces)<!-- setup:end --><!-- setup:if api&worker --> and <!-- setup:end --><!-- setup:if worker -->[the traces of the worker](../../apps/worker/README.md#traces)<!-- setup:end -->.

## Update

1. Make a backup, to be able to go back:

   ```sh
   docker compose exec backup backup now
   ```

   A deployment from before the `backup` service does not have it. Do step 2 first,
   and then run `docker compose up -d --wait backup`, which makes the first one.

2. Get the new version:

   - **Published:** download its two files again, as in [Deploy](#deploy), change
     `IMAGE_VERSION` in `.env` and run `docker compose pull`. The download replaces
     the changes that you made to those files: make them again, or keep them in
     your repository.
   - **Built on the server:** run `git checkout main && git pull` and
     `docker compose build`.

3. Apply its migrations and start it:

   ```sh
   docker compose run --rm migrate # setup:if api
   docker compose run --rm worker-migrate  # and the one of each other worker # setup:if worker
   docker compose up -d --wait
   ```

If a migration fails, stop there: the previous versions are still running. The
last command replaces them.
It takes the API down for a few seconds. <!-- setup:if api -->
The worker has one minute to finish its running jobs. <!-- setup:if worker -->
Browsers get the new web app the next time they load the page. <!-- setup:if web -->

## Go back to an earlier version

**It does not undo the migrations**: the earlier version runs on the database of
the newer one. First read the migrations in between. If the earlier version cannot
work with them, for example because they removed a column that it uses,
[restore the backup](#restore-a-backup) that you made before the update, which loses what was written after it.

1. Get the earlier version:

   - **Published:** download its two files, change `IMAGE_VERSION` in `.env` and
     run `docker compose pull`.
   - **Built on the server:** run `git checkout v1.1.0` and `docker compose build`.

2. Start it:

   ```sh
   docker compose up -d --wait
   ```

## Stop

```sh
docker compose down
```

The data stays in the volumes `scaffold_postgres-data`<!-- setup:if redis -->, `scaffold_redis-data`<!-- setup:end -->
and `scaffold_backups`. Adding `-v` **deletes the database and its backups**.

<!-- setup:if redis -->

`scaffold_redis-data` has the jobs<!-- setup:if events --> and the [messages](../../apps/api/README.md#integration-events)<!-- setup:end -->,
and `-v` deletes them too.

<!-- setup:end -->

## Backups

The `backup` service makes one when it starts for the first time, and then one a
day. It keeps the last 7, and deletes an old one only after it made a new one. If
the server was off when one was due, it makes it when it starts.

To change it, add to `.env` and run the `up` command again:

```sh
BACKUP_INTERVAL_HOURS=6
BACKUP_KEEP=28
```

- **What you can lose:** everything written after the last backup, so up to one
  day, or your `BACKUP_INTERVAL_HOURS`.
- **They are on the same disk as the database.** If the disk fails, both are lost:
  [copy them outside](#copy-them-outside-the-server). They also take its space,
  and PostgreSQL stops working if none is left.
- **They only have the database.**<!-- setup:if redis --> What waits in Redis, such as the jobs, is not in them.<!-- setup:end -->
- They are not encrypted. They have all the data of the users, and only the user
  of the service can read them.

To see them, or to make one now, which also counts for `BACKUP_KEEP`:

```sh
docker compose exec backup ls -l /backups
docker compose exec backup backup now
```

### Know if they fail

The service is `unhealthy` while the last backup or its copy outside failed, or if
there is no recent one. It tries again 10 minutes later. This command prints why
and fails, so a monitor of the server can run it:

```sh
docker compose exec -T backup backup check
```

### Copy them outside the server

To a bucket of any storage compatible with S3. Create it, private, and a key that
can list it, and read and write its files. Then add to `.env` and run the `up`
command again:

```sh
BACKUP_S3_ENDPOINT=https://s3.eu-west-1.amazonaws.com
BACKUP_S3_REGION=eu-west-1
BACKUP_S3_BUCKET=my-bucket/scaffold
BACKUP_S3_ACCESS_KEY_ID=your-key
BACKUP_S3_SECRET_ACCESS_KEY=your-secret
```

The bucket can have a folder after it. Leave the region out if your storage has
none. Each backup is copied when it is made, and the ones that are missing too.

**The server never deletes the copies**, so its key needs no permission to do it. It
can still overwrite them: turn on the versions of the bucket to be able to undo that.
Set in the bucket a lifecycle rule that deletes the old ones, later than the server
does, or they are copied again.

Without S3, copy them to a folder, and from there to another machine:

```sh
(umask 077 && mkdir -p copies && docker compose cp backup:/backups/. ./copies)
```

### Restore a backup

It **replaces the whole database**, and what was written after the backup is lost.

1. To return to an earlier version, [get it](#go-back-to-an-earlier-version)
   first, without starting it.

2. Stop what uses the database:

   ```sh
   docker compose stop api # setup:if api
   docker compose stop worker  # and each other worker # setup:if worker
   ```

3. Restore it, with its name in `/backups` or from a file of the server:

   ```sh
   docker compose exec backup restore scaffold-20270131-030000.dump --replace
   docker compose exec -T backup restore - --replace < copy.dump
   ```

   Without `--replace` it only restores into an empty database, with no tables. It
   first reads the backup into a new database, which needs space for both: if that
   fails, the current one stays as it was.

4. Start everything. It applies the migrations that are newer than the backup:

   ```sh
   docker compose up -d --wait
   ```

On a new server, [deploy](#deploy) first, without the settings of the bucket, and
then restore a copy from outside with the same steps. The deployment made a backup of
the empty database: run `docker compose exec backup backup now` before you add the
settings of the bucket, so that the newest one has the data.

A new major version of PostgreSQL cannot read the existing volume: copy a backup
out of the server's volumes and restore it into a new one. Renovate does not merge
those updates by itself.
