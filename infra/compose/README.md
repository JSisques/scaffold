# Deploy with Docker Compose

Runs PostgreSQL, the migrations and the API on one server. The images are built
on that server.

## Deploy

You need Git and Docker with the Compose plugin. From the repository root on the
server:

1. Create `infra/compose/.env` with the database password. Git ignores the file.

   ```sh
   (umask 077 && echo "POSTGRES_PASSWORD=$(openssl rand -hex 32)" > infra/compose/.env)
   ```

   Run it once: PostgreSQL only reads the password when it creates the database,
   so changing the file later locks the API out. The password is part of a URL;
   if you choose your own, use only letters and digits.

2. Build and start everything:

   ```sh
   docker compose -f infra/compose/compose.yml up -d --build --wait
   ```

3. Check it:

   ```sh
   curl http://localhost:3000/health/ready
   ```

If a migration fails, the API does not start. See why with
`docker compose -f infra/compose/compose.yml logs migrate`.

## Reach the API

It has no authentication yet, so it only listens on the server's `127.0.0.1`,
and PostgreSQL is not published at all. From your computer, open an SSH tunnel:

```sh
ssh -L 3000:localhost:3000 user@server
```

The API limits the requests of each IP address, but here all of them come from
the Docker network, so **everyone shares one limit**. To change it, set
`RATE_LIMIT`, in requests per minute, in `infra/compose/.env` and run the `up`
command again. If you put a reverse proxy in front, see
[Behind a proxy](../../apps/api/README.md#behind-a-proxy).

## Metrics

They are off. To turn them on, add a token to `infra/compose/.env` and start the
API again:

```sh
echo "METRICS_TOKEN=$(openssl rand -hex 32)" >> infra/compose/.env
docker compose -f infra/compose/compose.yml up -d --wait
```

`GET /metrics` then answers to that bearer token, also only on the server's
`127.0.0.1`. See [the metrics of the API](../../apps/api/README.md#metrics).

## Update

```sh
git pull
docker compose -f infra/compose/compose.yml build
docker compose -f infra/compose/compose.yml run --rm migrate
docker compose -f infra/compose/compose.yml up -d --wait
```

If `migrate` fails, stop there: the previous API is still running. The last
command replaces it, which takes it down for a few seconds. There is no automatic
rollback, and going back to an older version does not undo its migrations.

## Stop

```sh
docker compose -f infra/compose/compose.yml down
```

The data stays in the `scaffold_postgres-data` volume. Adding `-v` **deletes the
database**.

## Back up

Backups are not automated. To take one by hand:

```sh
(umask 077 && docker compose -f infra/compose/compose.yml exec -T postgres \
  pg_dump -U scaffold -Fc scaffold > ~/scaffold.dump)
```

A new major version of PostgreSQL cannot read the existing volume: dump the data
and restore it into a new one. Renovate does not merge those updates by itself.
