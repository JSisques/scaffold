# Deploy with Docker Compose

Runs PostgreSQL, Redis, the migrations, the API, the worker and the web app on one
server. The images are built on that server.

## Deploy

You need Git, Docker with the Compose plugin and an
[OpenID Connect provider](#the-provider). From the repository root on the server:

1. Create `infra/compose/.env` with the database password. Git ignores the file.

   ```sh
   (umask 077 && echo "POSTGRES_PASSWORD=$(openssl rand -hex 32)" > infra/compose/.env)
   ```

   Run it once: PostgreSQL only reads the password when it creates the database,
   so changing the file later locks the API out. The password is part of a URL;
   if you choose your own, use only letters and digits.

2. [Register the app in your provider](#the-provider), and add its settings to
   the same file.

3. Build and start everything:

   ```sh
   docker compose -f infra/compose/compose.yml up -d --build --wait
   ```

4. Check it:

   ```sh
   curl http://localhost:3000/health/ready
   curl http://localhost:8080/api/health/ready   # through the web app
   ```

`--wait` also waits for the worker, which has no published port. After a stop of
more than 5 minutes, the worker is ready once it
[stores a heartbeat again](../../apps/worker/README.md#health), up to a minute
later.

If a migration fails, its app does not start. See why with
`docker compose -f infra/compose/compose.yml logs migrate worker-migrate`.

## The provider

The app stores no users or passwords: they sign in at your provider, which has to
serve HTTPS. In it, create a confidential client for the web app:

- Authorization code flow with PKCE, and refresh tokens.
- Redirect URI: the address of the web app followed by `/auth/callback`.
- An API, or audience, whose access tokens are JWT and carry the
  [permissions](../../apps/api/README.md#permissions).

Then add to `infra/compose/.env`:

```sh
AUTH_ISSUER=https://your-provider.example
AUTH_AUDIENCE=scaffold-api
AUTH_CLIENT_ID=your-client
AUTH_CLIENT_SECRET=your-secret
AUTH_REDIRECT_URI=https://app.example/auth/callback
```

The users can only use the web app at the address of `AUTH_REDIRECT_URI`. With the
[SSH tunnel](#reach-the-web-app-and-the-api), it is
`http://localhost:8080/auth/callback`.

The optional `AUTH_SCOPE`, `AUTH_PERMISSIONS_CLAIM` and `AUTH_TENANT_CLAIM`
depend on the provider: see
[the claims](../../apps/api/README.md#claims).

## Reach the web app and the API

They serve plain HTTP, which would send tokens in the clear, so they only listen
on the server's `127.0.0.1`. PostgreSQL, Redis, the worker and
the [gRPC port](../../apps/api/README.md#grpc) of the API are not published at
all. gRPC listens on `50051` only on the networks of Compose, and nothing calls
it yet.
`GRPC_REFLECTION=true` in `infra/compose/.env` turns on its reflection. To open
the others, put a proxy with HTTPS in front of `web`. To try them from your
computer, open an SSH tunnel:

```sh
ssh -L 8080:localhost:8080 -L 3000:localhost:3000 user@server
```

Then open `http://localhost:8080` for the web app. The API is on port 3000.

The API limits the requests of each IP address. The web app tells it the address
of its client, but everyone who comes through `127.0.0.1`, as with the tunnel,
has the same one, so **they share one limit**. To change it, set
`RATE_LIMIT`, in requests per minute, in `infra/compose/.env` and run the `up`
command again.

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

To deploy without the web app, delete from `compose.yml` the `web` service, the
`proxy` network, and `TRUST_PROXY` and `networks` of `api`. Then run the `up`
command with `--remove-orphans`.

## Metrics

They are off. To turn them on, add a token to `infra/compose/.env` and start the
API again:

```sh
echo "METRICS_TOKEN=$(openssl rand -hex 32)" >> infra/compose/.env
docker compose -f infra/compose/compose.yml up -d --wait
```

`GET /metrics` then answers to that bearer token, also only on the server's
`127.0.0.1`. See [the metrics of the API](../../apps/api/README.md#metrics).

## Traces

They are off. To turn them on, add to `infra/compose/.env` the URL of an
OpenTelemetry collector that the API and the worker can reach, and run the `up` command again:

```sh
OTEL_EXPORTER_OTLP_ENDPOINT=https://collector.example:4318
```

If it needs a credential, also add `OTEL_EXPORTER_OTLP_HEADERS` to the
`environment` of `api` and of `worker`. See
[the traces of the API](../../apps/api/README.md#traces) and
[the ones of the worker](../../apps/worker/README.md#traces).

## Update

```sh
git pull
docker compose -f infra/compose/compose.yml build
docker compose -f infra/compose/compose.yml run --rm migrate
docker compose -f infra/compose/compose.yml run --rm worker-migrate
docker compose -f infra/compose/compose.yml up -d --wait
```

If a migration fails, stop there: the previous versions are still running. The
last command replaces them, which takes the API down for a few seconds. The worker
has one minute to finish its running jobs. Browsers get the new web app the next
time they load the page. There is no automatic
rollback, and going back to an older version does not undo its migrations.

## Stop

```sh
docker compose -f infra/compose/compose.yml down
```

The data stays in the volumes `scaffold_postgres-data` and `scaffold_redis-data`,
which has the jobs and the
[messages](../../apps/api/README.md#integration-events). Adding `-v` **deletes the
database, the jobs and the messages**.

## Back up

Backups are not automated. To take one by hand:

```sh
(umask 077 && docker compose -f infra/compose/compose.yml exec -T postgres \
  pg_dump -U scaffold -Fc scaffold > ~/scaffold.dump)
```

A new major version of PostgreSQL cannot read the existing volume: dump the data
and restore it into a new one. Renovate does not merge those updates by itself.
