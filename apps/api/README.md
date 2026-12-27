# @repo/api

A [NestJS](https://nestjs.com/) API app for the `scaffold` monorepo: a DDD/CQRS
base on [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit) and
[`@jsisques/nestjs-kit`](https://github.com/JSisques/nestjs-kit), with
PostgreSQL and [MikroORM](https://mikro-orm.io/), served over REST, GraphQL,
MCP and [tRPC](https://trpc.io/), and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).

> **Authentication is pending: every endpoint is open** (REST, GraphQL, MCP and
> tRPC).
> Do not expose the app to an untrusted network.

`ddd-kit` defines the framework-free contracts. `nestjs-kit` connects them to
NestJS: request context, JSON logs, buses, problem details, health checks,
persistence, MCP, GraphQL and tRPC. The app only configures those modules, in
`src/app.module.ts`.

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait
export DATABASE_URL=postgres://scaffold:scaffold@localhost:5432/scaffold
# Jobs: Redis, and the package that the api imports.
docker compose -f apps/worker/docker-compose.yml up -d --wait
export REDIS_URL=redis://localhost:6379
pnpm --filter @repo/contracts build
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api db:seed   # optional: example data
pnpm --filter @repo/api build
pnpm --filter @repo/api start
```

## Environment variables

The app reads them from the process environment and fails at startup when one is
missing or invalid.

| Variable                      | Required | Meaning                                                                        |
| ----------------------------- | -------- | ------------------------------------------------------------------------------ |
| `DATABASE_URL`                | yes      | `postgres://` or `postgresql://` URL                                           |
| `METRICS_TOKEN`               | no       | Turns on the [metrics](#metrics); reading them needs it                        |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no       | Turns on the [traces](#traces) and says where they go                          |
| `PORT`                        | no       | Listening port, `3000` by default                                              |
| `RATE_LIMIT`                  | no       | [Requests per minute](#rate-limit) that each client can send, `100` by default |
| `REDIS_URL`                   | yes      | `redis://` or `rediss://` URL, for the [jobs](#jobs)                           |
| `TRUST_PROXY`                 | no       | [Proxies](#behind-a-proxy) that say the address of the client, none by default |

The compose file starts a local PostgreSQL with throwaway credentials, reachable
only from this machine. To deploy the app, see [`infra/`](../../infra/README.md).

PostgreSQL cancels any statement of the app that runs for over 30 seconds.
Migrations have no limit.

## Commands

```sh
pnpm --filter @repo/api dev          # start the app in watch mode
pnpm --filter @repo/api build        # compile to dist/
pnpm --filter @repo/api start        # run the built app
pnpm --filter @repo/api lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/api check-types  # TypeScript type-check
pnpm --filter @repo/api test         # script and unit tests, no database
pnpm --filter @repo/api test:e2e     # the real app against PostgreSQL
```

`test:e2e` builds the app first and needs the migrations applied. It uses the compose database when
`DATABASE_URL` is unset, and leaves the rows it creates there. The test of
`db:seed` uses its own database, `scaffold_seed_test`, on the same server.

The api imports the compiled [`@repo/contracts`](../../packages/contracts/).
Turborepo builds it. Before a command with `pnpm --filter`, run
`pnpm --filter @repo/contracts build`.

The [jobs](#jobs) need more for `test:e2e`: Redis, of which it uses the database
15, the migrations of the worker too, and the worker built:
`pnpm --filter "@repo/worker..." build`.

## Migrations

The app never changes the schema at startup. These commands build first and need
`DATABASE_URL`:

```sh
pnpm --filter @repo/api db:migrate           # apply pending migrations
pnpm --filter @repo/api db:migration:create  # diff the entities into a migration
pnpm --filter @repo/api db:migration:check   # fail if an entity change has no migration
```

Migrations and their schema snapshot live in `src/core/database/migrations/`;
commit both. CI runs `db:migration:check`, which compares the entities with the
snapshot and needs no running database. Keep the generated file name: a `--name` suffix breaks the lint
naming rule. The build does not clean `dist/`, so delete it after removing or
renaming a migration or an entity.

## Example data

A new database is empty. With the migrations applied, this command builds and
adds 60 notes, enough for three pages, and needs the variables of the app:

```sh
pnpm --filter @repo/api db:seed
```

The data is always the same, with fixed ids and dates. The command only adds the
notes that are missing: run it as often as you want, it neither changes nor
deletes what is there.

It is only for a local database: it refuses to run when `NODE_ENV` is
`production` or when the host of `DATABASE_URL` is not this machine. The build
leaves it out, so it is not in the image either.

Each context has its own seed next to its module, `<name>.seed.ts`, and the
command finds it by that suffix. It exports a `seed` function of the type `Seed`
(`src/core/seed/seed.type.ts`). Build the aggregates with their builder and save
them with the write repository, as `notes.seed.ts` does, so that the rules of the
domain apply. Give them fixed ids, and skip the ones that exist.

## Container images

`Dockerfile` has two targets, both running as a non-root user. The build context
is the repository root:

```sh
docker build -f apps/api/Dockerfile --target api -t scaffold-api .
docker build -f apps/api/Dockerfile --target migrate -t scaffold-migrate .
```

`api` holds the compiled app and its production dependencies. `migrate` applies
the pending migrations and exits; it is much larger because it keeps the
development dependencies, where the MikroORM CLI lives.

## Endpoints

HTTP errors are [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
`application/problem+json`. Every response carries `x-correlation-id`: the
client's one when it sends a valid one, else a new one.

`GET /health/live` answers 200 while the process runs; `GET /health/ready`
answers 503 when the database does not.

`POST /v1/notes/reports` asks the worker for a report: see [Jobs](#jobs).

Notes can be filtered and sorted by `title` (`eq`, `neq`, `in`, `contains`) and
`createdAt` (`eq`, `neq`, `gt`, `gte`, `lt`, `lte`). Pages hold 20 notes by
default and 100 at most.

### Rate limit

Each client can send 100 requests per minute, or what `RATE_LIMIT` says. It has
one count for REST, GraphQL, MCP and tRPC together. Over the limit, every
transport answers 429 with problem details, and `Retry-After` has the seconds to
wait. The minute starts with the first request of the client. `/health` has no
limit.

A client is an IP address, so the people who share one, as in an office, also
share its limit.

#### Behind a proxy

By default the app trusts no proxy, so it ignores `X-Forwarded-For`: otherwise a
client could make one up in each request and avoid the limit. But behind a proxy
every client then has the address of the proxy, and **all of them share one
limit**. If you have one, set `TRUST_PROXY` to its address, or to several,
separated by commas:

```sh
TRUST_PROXY=10.0.0.5,10.1.0.0/16
```

A network, such as `10.1.0.0/16`, trusts everything in it: anyone who calls the
app from there can make up an address.

#### With several replicas

The counts live in the memory of each replica, so the app needs no Redis. With
three replicas, a client can send up to three times the limit. To share the
counts, run `pnpm --filter @repo/api add ioredis` (the [jobs](#jobs) add it
already) and pass the connection in `app.module.ts`:

```ts
RateLimitModule.forRoot({
  // ...
  redis: { host: "redis", port: 6379, keyPrefix: "api:" },
}),
```

If that Redis goes down, each replica counts in its memory until it is back.

### Security headers and CORS

Every response has the default headers of [helmet](https://helmetjs.github.io/),
set in `src/core/http/configure-app.ts`. Outside production, the
`Content-Security-Policy` of `/graphql` also allows the scripts of GraphiQL.

Over https, `Strict-Transport-Security` makes browsers use only https for a year,
on the domain **and its subdomains**. If one of them still needs http, pass
`{ strictTransportSecurity: { includeSubDomains: false } }` to `helmet`.

CORS is closed, so a page of another domain cannot read the answers. The web app
does not need it: it calls the api through `/api`, on its own domain. To let
another domain in, list its exact origin, never `*`, in two places:

1. At the end of `configureApp`, for every transport:

   ```ts
   app.enableCors({ origin: ["https://app.example"] });
   ```

2. For MCP, which checks the origin on its own, also in `app.module.ts`:

   ```ts
   McpModule.forRoot({
     // ...
     allowedOrigins: ["https://app.example"],
   }),
   ```

### REST

```sh
curl -X POST http://localhost:3000/v1/notes \
  -H 'content-type: application/json' \
  -d '{"title":"Hello","content":"First note"}'

curl -g 'http://localhost:3000/v1/notes?filter[title][contains]=Hel&sort=-createdAt&page=1&pageSize=10'
```

Every controller is under `/v1`, with nothing to declare. Only REST has a version
in its path: `/graphql`, `/mcp`, `/trpc`, `/health` and `/metrics` keep theirs. A library
module that brings its own controllers needs `versionNeutral` in `app.module.ts`,
as MCP and tRPC have.

To break the contract of one endpoint, add its `v2` next to it, with its own DTOs:

```ts
import { Version } from "@nestjs/common";

@Get()
find() {} // GET /v1/notes, as before

@Version("2")
@Get()
findV2() {} // GET /v2/notes
```

The other endpoints stay in `/v1`, and each client changes the path of that one
when it is ready. Delete the old method when nobody calls it.

### GraphQL

`POST /graphql`, with a code-first schema. An operation whose complexity is over
100 is refused. Each field counts as 1, and an alias repeats the cost of its
field. To change the limit, set `maxComplexity` of `GraphqlModule.forRoot`.

```sh
curl http://localhost:3000/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"{ notes(criteria: { filters: [{ field: \"title\", operator: contains, value: \"Hel\" }], sorts: [{ field: \"createdAt\", direction: desc }], pagination: { page: 1, pageSize: 10 } }) { total items { id title createdAt } } }"}'
```

The mutation is `createNote(input: { title, content }) { id }`.

Outside production, open `http://localhost:3000/graphql` in a browser to use
GraphiQL. It loads its scripts from unpkg.

### MCP

`POST /mcp`, stateless streamable HTTP, with the tools `note-create` and
`note-find-by-criteria`. A request with an `Origin` header, which browsers send, is
answered 403: to let a web page call it, see
[Security headers and CORS](#security-headers-and-cors). Point an MCP client at
`http://localhost:3000/mcp`, or call it by hand:

```sh
curl http://localhost:3000/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"note-find-by-criteria","arguments":{"sorts":[{"field":"title","direction":"asc"}]}}}'
```

### tRPC

`/trpc`, with the procedures `notes.create` (mutation), `notes.findByCriteria`
(query) and `notes.created` (subscription). Errors have the `code` and `status`
of REST in `data.problem`. The input of `findByCriteria` is an object, as in MCP,
so each problem names its place in that object, and a field that it does not have
is refused.

```sh
curl http://localhost:3000/trpc/notes.create \
  -H 'content-type: application/json' \
  -d '{"title":"Hello","content":"First note"}'

curl -G http://localhost:3000/trpc/notes.findByCriteria \
  --data-urlencode 'input={"filters":[{"field":"title","operator":"contains","value":"Hel"}],"sorts":[{"field":"createdAt","direction":"desc"}]}'

curl -N http://localhost:3000/trpc/notes.created
```

`notes.created` sends each note when it is created, with any transport, over
server-sent events. **It only gets the notes created in its own replica**: with
more than one, a client misses the notes created in the others. Neither does it
send the ones created while a client was disconnected: load the list again after
a reconnection.

`TrpcModule.forRoot` in `app.module.ts` sets the limits: 10 calls in one batch
(over it, none runs) and 5 open subscriptions for each IP address, which every
client shares [behind a proxy](#behind-a-proxy) that the app does not trust. A
batch counts as one request for the [rate limit](#rate-limit).

The web app takes the types from here, with nothing to generate. The build
compiles `src/app-router.constants.ts`, and the package exports only the type of
that file:

```ts
import type { AppRouter } from "@repo/api";
```

Build the api before you check the types of a client. A new router goes in
`APP_ROUTER`, its key being its name in the client. Build each procedure with
`trpc` of `@jsisques/nestjs-kit/trpc`.

## Jobs

The api asks the [worker](../worker/README.md) to do something outside the
request. The example is a report with the number of notes:

```sh
curl -X POST http://localhost:3000/v1/notes/reports
# {"jobId":"0199..."}
```

- **202:** the job is in the queue. The worker builds the report when it takes it,
  also if it is stopped now, and stores it in `note_report` with that id. The api
  has no endpoint to read it.
- **503:** the api could not confirm that the job is in the queue: Redis is down,
  or did not answer in 2 seconds. It answers without waiting for Redis to be back.
  If Redis stopped answering in the middle, the job may still run later.

The rest of the api works without Redis, which is why `/health/ready` does not
check it.

The queue, the name of the job and the schema of its data are in
[`@repo/contracts`](../../packages/contracts/), which both apps import. A command
asks for the job through a port of `application/`, and its adapter, in
`infrastructure/messaging/bullmq/`, only turns it into the data of the contract.
`JobPublisher` of `src/core/queue/` enqueues it, with 3 attempts, and is what
answers 503. To add another job, follow
`src/contexts/note-reports/` (import `QueueModule` in your module, and map
`QueueUnavailableException` to 503) and, in the worker,
[its consumer](../worker/README.md#add-a-job-that-something-else-enqueues).

### A job or an integration event

- **A job** is an order: the api asks the worker to do something, and tells the
  user if it could not ask.
- **An integration event** is a fact: something already happened, and it must not
  be lost. It needs an outbox, which the template does not have yet
  ([#56](https://github.com/JSisques/scaffold/issues/56)).

A command that saves data must not also enqueue a job. Redis is not part of the
database transaction, so one of the two could fail alone: that case needs the
integration event.

## Logs

The app writes one JSON object per line to standard output, through
[pino](https://getpino.io). Entries written while a request is handled carry its
`correlationId`, and each command, query and batch of events is logged with its
outcome and duration.

## Metrics

They are off: without `METRICS_TOKEN` the app records nothing and `/metrics`
answers 404. With it, `GET /metrics` serves them in the format of
[Prometheus](https://prometheus.io) to who sends that token, and answers 401 to
anyone else. Use a long random one:

```sh
export METRICS_TOKEN=$(openssl rand -hex 32)
pnpm --filter @repo/api start

# In another terminal, with the same METRICS_TOKEN
curl -H "authorization: Bearer $METRICS_TOKEN" http://localhost:3000/metrics
```

| Metric                                                 | What it measures                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `http_server_request_duration`                         | Seconds of each request, by method, status and route                         |
| `bus_message_duration`, `bus_message_total`            | Milliseconds and number of commands, queries and events, by name and outcome |
| `process_cpu_time_total`, `process_memory_usage`       | CPU seconds and resident memory, in bytes                                    |
| `v8js_memory_heap_used`, `nodejs_eventloop_time_total` | Heap in use, in bytes, and seconds of the event loop, active or idle         |

GraphQL, MCP and tRPC have one route each: tell their operations apart by the
name of the command or query. An error of GraphQL or MCP may answer 200: when a
command or query fails, it is in `bus_message_total{outcome="error"}`.

No label has ids, tokens or data of the notes. Keep it so in your own metrics,
which you record by injecting `METRICS` of `@jsisques/nestjs-kit/cqrs`. Without
`METRICS_TOKEN` nothing provides it, so add `@Optional()`.

Each replica has its own metrics, which start from zero with it, so Prometheus
has to read them all. To send them elsewhere too, such as an OTLP collector, pass
[`readers`](https://github.com/JSisques/nestjs-kit#other-destinations) to
`MetricsModule.forRoot` in `app.module.ts`.

### See them in local

The `metrics` profile of the compose file starts Prometheus, reachable only from
this machine. It reads the app, on port 3000 of the machine, every 5 seconds.
Start it from a terminal with the same `METRICS_TOKEN`:

```sh
docker compose -f apps/api/docker-compose.yml --profile metrics up -d --wait
```

Open `http://localhost:9090/targets` to check that it reaches the app, and
`http://localhost:9090/query` to draw a query:

```promql
# Requests per second, by route
sum by (http_route) (rate(http_server_request_duration_count[1m]))

# Seconds that 95% of the requests stay under, by route
histogram_quantile(0.95, sum by (le, http_route) (rate(http_server_request_duration_bucket[1m])))

# Memory, in bytes
process_memory_usage
```

To stop only Prometheus, and also before starting it with another token, because
it keeps the one it was created with:

```sh
docker compose -f apps/api/docker-compose.yml rm -sf prometheus
```

## Traces

They are off: without `OTEL_EXPORTER_OTLP_ENDPOINT` the app starts no tracing and
sends nothing. With it, each request gives one
[OpenTelemetry](https://opentelemetry.io) trace, which says how long each part
took:

```text
POST
  NoteCreateHandler
    pg.query:BEGIN
    pg.query:INSERT
    pg.query:COMMIT
```

The value is the base URL of any destination that takes OTLP over HTTP, such as a
collector: the app adds `/v1/traces`. If it needs a credential, set
`OTEL_EXPORTER_OTLP_HEADERS`, such as `authorization=Bearer%20...`. To keep only
some of the traces, use
[`OTEL_TRACES_SAMPLER`](https://opentelemetry.io/docs/languages/sdk-configuration/general/).

Entries of the [logs](#logs) written inside a trace have its `trace_id`. Go from
the `x-correlation-id` of an answer to its logs, and from them to the trace.

No trace has bodies, tokens, the query string of the URL or the values of the SQL
statements, which are changed to `?`. They do have the path of the URL, the
address of the client and its `user-agent`, and the host, the system user and the
arguments of the process. Keep it so in your own spans, and
write values in a raw statement only between single quotes, or better as
parameters.

If the destination is down, the app keeps answering and loses those traces, with
no warning until it stops. To see why, set `OTEL_LOG_LEVEL=error`. On SIGTERM it sends the last
ones before it exits, and waits a few seconds at most.

`src/core/tracing/` starts the SDK. It has to be the first import of `main.ts`
after `reflect-metadata`: what is imported before it is not traced.

### See them in local

The `traces` profile of the compose file starts
[Jaeger](https://www.jaegertracing.io), reachable only from this machine. It
keeps the traces in memory:

```sh
docker compose -f apps/api/docker-compose.yml --profile traces up -d --wait
export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
pnpm --filter @repo/api start
```

Send a request, open `http://localhost:16686` a few seconds later and look for
the service `api`. To stop only Jaeger:

```sh
docker compose -f apps/api/docker-compose.yml rm -sf jaeger
```

## Structure

```text
src/
  main.ts, seed.ts, app.module.ts, app-router.constants.ts
  core/         what the kits do not cover: config, clock, database, tracing,
                the HTTP setup, the page sizes, the root GraphQL query and
                the command that adds the example data
  contexts/
    notes/      the example bounded context
      domain/          aggregate and its builder, value objects, event,
                       view model, repository ports
      application/     note-create command, note-find-by-criteria query
      infrastructure/  MikroORM entity, mapper, write and read repositories
      transport/       rest, graphql, mcp, trpc
      notes.module.ts, notes.seed.ts
test/           end-to-end specs
```

The layers and file names are enforced by lint: `domain` depends on nothing,
`application` on `domain`, and `infrastructure` and `transport` on both, never
on each other. Transports only use the bus ports.

An aggregate is only built by its builder, and lint enforces it: handlers and
mappers inject the builder factory. `create()` builds nothing, it only records
the creation event, so a mapper does not call it.

A domain event carries plain values, always in `data`. Its `aggregateType` is the
name of the aggregate class, so a bundler must not minify the class names. Lint
enforces the shape of events.

Each transport declares its own response DTOs. In REST, MCP and tRPC a mapper writes
them field by field; in GraphQL the `@Field` declarations do it. A new field in
the view model reaches an API only when someone adds it there, and each API can
answer something different: every field costs tokens to the model that reads MCP,
for example.

Handlers are marked with `@CommandHandler`, `@QueryHandler` or `@EventHandler`,
and MCP tools with `@McpTool()`. The tRPC router of a context is a provider with
a `router`. A command runs in one database transaction, and
its domain events are published after the commit.

Inside `src/`, only `./` is relative: modules of other folders are imported with
`@/`, the alias of `src/`. The build rewrites it to relative paths, and lint
rejects `../`.

## Add a context

1. Create `src/contexts/<name>/` with the folders above, following `notes`. Each
   artifact has its own folder, `<kind>/<name>/<name>.<suffix>.ts`; lint says
   which ones need a spec. Use cases start with the entity: `note-create`, not
   `create-note`. The class of a value object ends in `ValueObject`:
   `NoteTitleValueObject`, in `note-title.vo.ts`. The other names come from the
   file too, and tokens end in `_TOKEN`: `NOTE_READ_REPOSITORY_TOKEN`, in
   `note-read.repository.ts`. The input of a command has plain values, its
   constructor converts them to value objects, and the handler receives those.
2. Declare its `<name>.module.ts`: register the entities with
   `MikroOrmModule.forFeature`, and the handlers, repositories, controllers,
   resolvers, tools and routers as providers, and list each tRPC router in
   `src/app-router.constants.ts`. Declare the HTTP status of its exception
   codes with `HttpErrorsModule.forFeature`. A write repository extends
   `MikroOrmWriteRepository`, and a read one `MikroOrmReadRepository`.
   Every list declares its `defaultPageSize` and `maxPageSize` in each transport;
   without them it does not compile. Use `DEFAULT_PAGE_SIZE` and
   `MAX_PAGE_SIZE` of `src/core/pagination/`; a context that needs other limits
   declares its own in its `application/constants/`.
   The table comes from the name of the entity, which is the one of its file:
   `order-line.entity.ts`, `OrderLineEntity`, table `order_line`. Do not write
   `tableName`.
3. Import the module in `app.module.ts`. If you want [example data](#example-data),
   add its `<name>.seed.ts`.
4. Run `pnpm --filter @repo/api db:migration:create`, read what it generates and
   apply it. Renaming an entity renames its table, and the generated migration
   drops the old one with its rows: rewrite it to rename the table and its
   primary key.

## Remove a transport

- **REST:** first [remove the jobs](#remove-the-jobs), whose endpoint is REST.
  Then delete `transport/rest/`, the `REST` lines of `notes.module.ts`
  with their imports, `test/notes-rest.e2e-spec.ts`,
  `test/notes-traces.e2e-spec.ts` and `test/notes-trpc-rest.e2e-spec.ts`. Delete the versioning too: the `REST`
  lines of `core/http/configure-app.ts` with their import,
  `core/http/version-neutral.ts`, and `versionNeutral` in `app.module.ts`,
  leaving the modules that it wraps. Health and the problem details stay.
- **GraphQL:** delete `transport/graphql/`, `src/core/graphql/`, the `GraphQL`
  lines of `notes.module.ts`, `app.module.ts` and `core/http/configure-app.ts`
  with their imports, and `test/notes-graphql.e2e-spec.ts`.
- **MCP:** delete `transport/mcp/`, the `MCP` lines of `notes.module.ts` and
  `app.module.ts` with their imports, and `test/notes-mcp.e2e-spec.ts`.
- **tRPC:** delete `transport/trpc/`, `src/app-router.constants.ts`, the `tRPC`
  lines of `notes.module.ts` and `app.module.ts` with their imports,
  the `test/notes-trpc*.e2e-spec.ts` files, `execArgv` in `vitest.config.mts` and `exports`
  in `package.json`. A client that imports `AppRouter` stops compiling.

In `test/security-headers.e2e-spec.ts`, `test/rate-limit.e2e-spec.ts` and
`test/notes-metrics.e2e-spec.ts`, delete the cases of that transport too. Then
remove the dependencies nothing else imports from `package.json`.

## Remove the jobs

This leaves the api without Redis and BullMQ.

1. In the api, delete `src/contexts/note-reports/`, `src/core/queue/`,
   `test/note-reports.e2e-spec.ts` and `test/redis-proxy.ts`.
2. Delete the lines under `// Jobs` in `src/app.module.ts`, `eslint.config.mjs`,
   `turbo.json` (`REDIS_URL` and what waits for `^build`) and
   `test/setup-env.ts`.
3. Remove `@repo/contracts`, `bullmq` and `ioredis` from `package.json`.
4. Delete `REDIS_URL` of `api`, under `# Jobs`, in `infra/compose/compose.yml`.
5. In the worker, delete `src/contexts/note-reports/`,
   `src/core/queue/parse-job-data*`, `test/note-reports.e2e-spec.ts`, the
   `NoteReportsModule` lines of `app.module.ts` and `@repo/contracts` of
   `package.json`.
6. Delete `dist/` of both apps, which still has the deleted files.
7. Its table: if its migration was never applied, delete the file that creates
   `note_report` and that table from `.snapshot-worker.json`. Otherwise run
   `pnpm --filter @repo/worker db:migration:create`, which drops it.
8. Delete `packages/contracts/` and run `pnpm install`.
9. Delete what the READMEs and `AGENTS.md` say about the jobs.

## Remove the example

The report of the [jobs](#jobs) counts the notes, so
[remove the jobs](#remove-the-jobs) too.

1. Delete `src/contexts/notes/` and the `test/notes-*.e2e-spec.ts` files.
2. Remove the `NotesModule` lines from `app.module.ts`, and `notes` with its
   import from `src/app-router.constants.ts`.
3. Delete the migrations in `src/core/database/migrations/` and `dist/`, and
   leave `"tables": []` in the snapshot. Do not delete the snapshot: without it,
   MikroORM compares with the database, and the next migration would drop the
   tables of the worker. If they were already applied, drop the `note` table, or
   recreate the local database with
   `docker compose -f apps/api/docker-compose.yml down -v`.
