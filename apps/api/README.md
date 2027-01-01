# @repo/api

A [NestJS](https://nestjs.com/) API app for the `scaffold` monorepo: a DDD/CQRS
base on [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit) and
[`@jsisques/nestjs-kit`](https://github.com/JSisques/nestjs-kit), with
PostgreSQL and [MikroORM](https://mikro-orm.io/),<!-- setup:if events --> with [integration events](#integration-events) over [BullMQ](https://bullmq.io) on Redis,<!-- setup:end --> served over the [transports](#endpoints) below, and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).
Users sign in at an external OpenID Connect provider: see
[Authentication](#authentication).

`ddd-kit` defines the framework-free contracts. `nestjs-kit` connects them to
NestJS: request context, JSON logs, buses, problem details, health checks,
persistence<!-- setup:if events -->, messaging<!-- setup:end --><!-- setup:if jobs -->, jobs<!-- setup:end --> and the transports. The app only configures those
modules, in `src/core/core.module.ts`.

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL and the provider
# setup:if worker&jobs|worker&events
docker compose -f apps/worker/docker-compose.yml up -d --wait  # Redis
# setup:end
cp apps/api/.env.example apps/api/.env
pnpm --filter @repo/contracts build   # what the api imports # setup:if contracts
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api db:seed   # optional: example data # setup:if notes
pnpm --filter @repo/api build
pnpm --filter @repo/api start
```

## Environment variables

The app reads them from the process environment and fails at startup when one is
missing or invalid. `dev`, `start` and `db:*` also read them from
`apps/api/.env`, if it exists. A variable that is already in the environment
wins. Git ignores that file, and the image does not have it.

| Variable                      | Required | Meaning                                                                                                        |
| ----------------------------- | -------- | -------------------------------------------------------------------------------------------------------------- |
| `AUTH_AUDIENCE`               | yes      | The `aud` that the [access tokens](#authentication) of this api have                                           |
| `AUTH_CLIENT_ID`              | yes      | Client of the web app in the provider, for the [session](#session-endpoints) <!-- setup:if web -->             |
| `AUTH_CLIENT_SECRET`          | yes      | Secret of that client <!-- setup:if web -->                                                                    |
| `AUTH_ISSUER`                 | yes      | URL of the provider, exactly as in the `iss` of its tokens. `https://`, or `http://` for a loopback host       |
| `AUTH_PERMISSIONS_CLAIM`      | no       | Claim with the [permissions](#permissions), `scope` by default                                                 |
| `AUTH_REDIRECT_URI`           | yes      | The `/auth/callback` of the web app. Its origin is the only one that can use the session <!-- setup:if web --> |
| `AUTH_SCOPE`                  | no       | Scopes of the sign in, with `openid`. `openid offline_access` by default <!-- setup:if web -->                 |
| `AUTH_TENANT_CLAIM`           | no       | Claim with the tenant of the user, `tenant_id` by default                                                      |
| `DATABASE_URL`                | yes      | `postgres://` or `postgresql://` URL                                                                           |
| `GRPC_PORT`                   | no       | Port of [gRPC](#grpc), `50051` by default. It must differ from `PORT` <!-- setup:if grpc -->                   |
| `GRPC_REFLECTION`             | no       | `true` turns on the [reflection](#grpc) of gRPC, `false` by default <!-- setup:if grpc -->                     |
| `METRICS_TOKEN`               | no       | Turns on the [metrics](#metrics); reading them needs it                                                        |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no       | Turns on the [traces](#traces) and says where they go                                                          |
| `PORT`                        | no       | Listening port, `3000` by default                                                                              |
| `RATE_LIMIT`                  | no       | [Requests per minute](#rate-limit) that each client can send, `100` by default                                 |
| `REDIS_URL`                   | yes      | `redis://` or `rediss://` URL <!-- setup:if api-redis -->                                                      |
| `TRUST_PROXY`                 | no       | [Proxies](#behind-a-proxy) that say the address of the client, none by default                                 |

The migrations need only `DATABASE_URL`. The provider does not have to be running
when the app starts.

Docker Compose starts a local PostgreSQL with throwaway credentials and a local
[provider](#local-provider)<!-- setup:if jobs|events -->, and also a local Redis with no password<!-- setup:end -->. All are reachable only
from this machine. To deploy the app,
see [`infra/`](../../infra/README.md).

PostgreSQL cancels any statement of the app that runs for over 30 seconds.
Migrations have no limit.

## Commands

```sh
pnpm --filter @repo/api dev          # start the app in watch mode
pnpm --filter @repo/api build        # compile to dist/
pnpm --filter @repo/api start        # run the built app
pnpm --filter @repo/api lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/api check-types  # TypeScript type-check
pnpm --filter @repo/api test         # unit tests, no database
pnpm --filter @repo/api test:e2e     # the real app against its services
```

`test:e2e` builds the app first and needs the migrations applied. It uses the compose services when
the variables of the services are unset, and leaves the rows it creates there.

<!-- setup:if notes -->

The tests of `db:seed`<!-- setup:if events&rest --> and of the [messages](#integration-events)<!-- setup:end --> use databases of their own on the same server, so the user
of `DATABASE_URL` must be able to create them.

<!-- setup:end -->
<!-- setup:if jobs|events -->

In Redis it uses the database<!-- setup:if events&notes&rest -->s 14 and<!-- setup:end --> 15.

<!-- setup:end -->

It needs no identity provider: `test/fake-provider.ts` starts one and signs the tokens.

<!-- setup:if contracts -->

The api imports the compiled [`@repo/contracts`](../../packages/contracts/).
Turborepo builds it. Before a command with `pnpm --filter`, run
`pnpm --filter @repo/contracts build`.

<!-- setup:end -->
<!-- setup:if jobs -->

The [jobs](#jobs) need more for `test:e2e`: the migrations of the worker too, and
the worker built: `pnpm --filter "@repo/worker..." build`.

<!-- setup:end -->

<!-- setup:if versioned -->

## OpenAPI document

`openapi.json` describes the REST endpoints, with their <!-- setup:if rest -->filters, pages and <!-- setup:end -->errors. After you change one, write it again from the root, with no database,
and commit what changes:

```sh
pnpm run openapi
```

<!-- setup:if web -->

It also writes the types of the [web app](../web/README.md).

<!-- setup:end -->

CI fails when what it writes is out of date. Do not edit it by hand: it comes from
the code.

- **Body:** the Zod schema of `@Body({ schema })`, with nothing to add.
- **Answer:** the class of the response, with `@ApiProperty` in each field. Name
  it in the controller with `@ApiOkResponse`<!-- setup:if rest&notes -->, as `@ApiOkResponse({ type: NotePageRestResponseDto })`<!-- setup:end -->.
- **List:** `@ListCriteria` reads the filters, the sort and the page, and
  describes them. Use it instead of `@QueryCriteria`. <!-- setup:if rest -->
- **Errors:** `@ApiProblems(400, 413, 415)`, which are the ones of any `POST`,
  with the ones of its use case. All the endpoints have 429 and 500.

`test/openapi.e2e-spec.ts` checks that the real answers match the document. Add
the ones of each new endpoint. The API does not serve the document.

<!-- setup:end -->

<!-- setup:if graphql -->

## GraphQL schema

`schema.graphql` is the schema that the resolvers define.<!-- setup:if web-graphql --> The [web app](../web/README.md#graphql-documents) generates its types from it.<!-- setup:end --> After a
change in a resolver or in its DTOs, write them again, from the root of the
repository:

```sh
pnpm run graphql
```

It needs no database. CI runs it too, and fails if a file is different. Do not edit
the file. `test/graphql-schema.e2e-spec.ts` checks that it is the schema that the api
serves.

<!-- setup:end -->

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

A new database is empty. With the migrations applied, this command builds and adds
the example data of the contexts, and needs the variables of the app:

```sh
pnpm --filter @repo/api db:seed
```

<!-- setup:if notes -->

It adds 60 notes, enough for three pages. The data is always the same, with fixed
ids and dates. The command only adds the notes that are missing: run it as often as you want, it neither changes nor
deletes what is there.

<!-- setup:end -->

It is only for a local database: it refuses to run when `NODE_ENV` is
`production` or when the host of `DATABASE_URL` is not this machine. The build
leaves it out, so it is not in the image either.

Each context has its own seed next to its module, `<name>.seed.ts`, and the
command finds it by that suffix. It exports a `seed` function of the type `Seed`
(`src/core/seed/seed.type.ts`). Build the aggregates with their builder and save
them with the write repository, <!-- setup:if notes -->as `notes.seed.ts` does, <!-- setup:end -->so that the rules of the
domain apply. Give them fixed ids, and skip the ones that exist.

## Container image

`Dockerfile` builds one image, which runs as a non-root user. The build context
is the repository root:

```sh
docker build -f apps/api/Dockerfile -t scaffold-api .
```

It holds the compiled app and its production dependencies. With the command
`node dist/migrate.js`, instead of its own, it applies the pending migrations and
exits. Run it before you start a new version: if it fails, the earlier one is still
running.

## Endpoints

HTTP errors are [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
`application/problem+json`. Every response carries `x-correlation-id`: the
client's one when it sends a valid one, else a new one.

`GET /health/live` answers 200 while the process runs; `GET /health/ready`
answers 503 when the database does not.

<!-- setup:if jobs|events -->

It does not check Redis: the app works without it<!-- setup:if events -->, as [it says below](#when-redis-is-down)<!-- setup:end --><!-- setup:if jobs -->, except for the [jobs](#jobs)<!-- setup:end -->.

<!-- setup:end -->

Both are public<!-- setup:if grpc -->, and so are the health and reflection services of [gRPC](#grpc), which listens on a port of its own, `50051` by default<!-- setup:end -->. Every
other endpoint of any transport needs an [access token](#authentication).

<!-- setup:if notes -->

The examples below have it in `TOKEN`:

```sh
export TOKEN=... # an access token of your provider
```

<!-- setup:end -->
<!-- setup:if jobs -->

`POST /v1/notes/reports` asks the worker for a report: see [Jobs](#jobs).

<!-- setup:end -->
<!-- setup:if notes -->

Notes can be filtered and sorted by `title` (`eq`, `neq`, `in`, `contains`) and
`createdAt` (`eq`, `neq`, `gt`, `gte`, `lt`, `lte`). Pages hold 20 notes by
default and 100 at most.

<!-- setup:end -->

### Rate limit

Each client can send 100 requests per minute, or what `RATE_LIMIT` says. It has
one count for every transport together. Over the limit, every
HTTP transport answers 429 with problem details, and `Retry-After` has the
seconds to wait. The minute starts with the first request of the client.

<!-- setup:if grpc -->

gRPC ends the call with `RESOURCE_EXHAUSTED`, with the seconds
in `retry-after` of the trailers, and a stream counts once, when it opens.

<!-- setup:end -->

`/health` has no limit<!-- setup:if grpc -->, and neither have the health and reflection services of gRPC<!-- setup:end -->.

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

The counts live in the memory of each replica<!-- setup:if jobs|events -->, so the limit needs no Redis<!-- setup:end -->. With
three replicas, a client can send up to three times the limit.

<!-- setup:if jobs|events -->

To share the counts, pass the connection of a Redis in `core.module.ts`. `ioredis` is already
installed, for the <!-- setup:if events -->[messages](#integration-events)<!-- setup:end --><!-- setup:if jobs&events --> and the <!-- setup:end --><!-- setup:if jobs -->[jobs](#jobs)<!-- setup:end -->:

```ts
RateLimitModule.forRoot({
  // ...
  redis: { host: "redis", port: 6379, keyPrefix: "api:" },
}),
```

If that Redis goes down, each replica counts in its memory until it is back.

<!-- setup:end -->

### Stop

On SIGTERM the api goes on answering while clients keep HTTP connections open, for
5 seconds at most, and each answer has `Connection: close`: the client opens the next
connection to another replica. Without it, a request sent on a connection that is
being closed is lost. `GET /health/ready` answers 503 meanwhile. After the 5 seconds it
logs a warning with the number of connections that clients still keep, and closes them.

Then it <!-- setup:if trpc -->ends the tRPC subscriptions and <!-- setup:end -->gives the requests in progress 10 seconds
to finish. <!-- setup:if grpc -->[gRPC](#grpc) does not wait for this: it stops on SIGTERM too. <!-- setup:end -->All of it
can take more than the 10 seconds that Docker gives by default, so what is in
[`infra/`](../../infra/README.md) gives it 30.

### Security headers and CORS

Every response has the default headers of [helmet](https://helmetjs.github.io/),
set in `src/core/http/configure-app.ts`.<!-- setup:if graphql --> Outside production, the `Content-Security-Policy` of `/graphql` also allows the scripts of GraphiQL.<!-- setup:end -->

Over https, `Strict-Transport-Security` makes browsers use only https for a year,
on the domain **and its subdomains**. If one of them still needs http, pass
`{ strictTransportSecurity: { includeSubDomains: false } }` to `helmet`.

CORS is closed, so a page of another domain cannot read the answers.<!-- setup:if web --> The web app does not need it: it calls the api through `/api`, on its own domain.<!-- setup:end --> To let
another domain in, list its exact origin, never `*`, at the end of
`configureApp`, for every transport:

```ts
app.enableCors({ origin: ["https://app.example"] });
```

<!-- setup:if mcp -->

MCP checks the origin on its own, so list it also in `core.module.ts`:

```ts
McpModule.forRoot({
  // ...
  allowedOrigins: ["https://app.example"],
}),
```

<!-- setup:end -->

<!-- setup:if versioned -->

### REST

<!-- setup:if rest&notes -->

```sh
curl -X POST http://localhost:3000/v1/notes \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title":"Hello","content":"First note"}'

curl -g -H "authorization: Bearer $TOKEN" \
  'http://localhost:3000/v1/notes?filter[title][contains]=Hel&sort=-createdAt&page=1&pageSize=10'

# Only the fields that you send change. NOTE_ID is the id of a note.
curl -X PATCH "http://localhost:3000/v1/notes/$NOTE_ID" \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title":"Hello again"}'

curl -X DELETE -H "authorization: Bearer $TOKEN" "http://localhost:3000/v1/notes/$NOTE_ID"
```

A note that does not exist is answered 404 (`NOTE_NOT_FOUND`). If two requests
change the same note at the same time, one gets 409 (`VERSION_CONFLICT`): repeat
it.

<!-- setup:end -->

Every controller is under `/v1`, with nothing to declare. Only REST has a version
in its path: every other path, such as `/health` and `/metrics`, keeps its own.

<!-- setup:if mcp|trpc -->

A library module that brings its own controllers needs `versionNeutral` where it is
imported, as <!-- setup:if mcp -->MCP has in `core.module.ts`<!-- setup:end --><!-- setup:if mcp&trpc --> and <!-- setup:end --><!-- setup:if trpc -->tRPC in `app.module.ts`<!-- setup:end -->.

<!-- setup:end -->

To break the contract of one endpoint, add its `v2` next to it, with its own DTOs:

```ts
import { Version } from "@nestjs/common";

@Get()
find() {} // GET /v1/orders, as before

@Version("2")
@Get()
findV2() {} // GET /v2/orders
```

The other endpoints stay in `/v1`, and each client changes the path of that one
when it is ready. Delete the old method when nobody calls it.

<!-- setup:end -->

<!-- setup:if graphql -->

### GraphQL

`POST /graphql`, with a code-first schema. An operation whose complexity is over
100 is refused. Each field counts as 1, and an alias repeats the cost of its
field. To change the limit, set `maxComplexity` of `GraphqlModule.forRoot`.

<!-- setup:if notes -->

```sh
curl http://localhost:3000/graphql \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"query":"{ notes(criteria: { filters: [{ field: \"title\", operator: contains, value: \"Hel\" }], sorts: [{ field: \"createdAt\", direction: desc }], pagination: { page: 1, pageSize: 10 } }) { total items { id title createdAt } } }"}'
```

The mutations are `createNote(input: { title, content })`,
`updateNote(input: { id, title, content })`, where you send only what changes,
and `deleteNote(input: { id })`. Each one answers the `id`.

<!-- setup:end -->

Outside production, open `http://localhost:3000/graphql` in a browser to use
GraphiQL. It loads its scripts from unpkg. Set the token in its headers tab, as
`{ "authorization": "Bearer ..." }`.

<!-- setup:end -->

<!-- setup:if mcp -->

### MCP

`POST /mcp`, stateless streamable HTTP<!-- setup:if notes -->, with the tools `note-create`, `note-update`, `note-delete` and `note-find-by-criteria`<!-- setup:end -->. A request with an
`Origin` header, which browsers send, is
answered 403: to let a web page call it, see
[Security headers and CORS](#security-headers-and-cors). Point an MCP client at
`http://localhost:3000/mcp`.

<!-- setup:if notes -->

Or call it by hand:

```sh
curl http://localhost:3000/mcp \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"note-find-by-criteria","arguments":{"sorts":[{"field":"title","direction":"asc"}]}}}'
```

<!-- setup:end -->

Each request carries one message. A JSON-RPC batch is answered 400 and runs no
tool, even with a single message in it.

<!-- setup:end -->

<!-- setup:if trpc -->

### tRPC

`/trpc`<!-- setup:if notes -->, with the procedures `notes.create`, `notes.update` and `notes.delete` (mutations), `notes.findByCriteria` (query) and `notes.created` (subscription)<!-- setup:end -->. Errors have the `code` and `status`
of their problem details in `data.problem`.

<!-- setup:if notes -->

The input of `findByCriteria` is an object,<!-- setup:if mcp --> as in MCP,<!-- setup:end -->
so each problem names its place in that object, and a field that it does not have
is refused.

```sh
curl http://localhost:3000/trpc/notes.create \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title":"Hello","content":"First note"}'

curl -G http://localhost:3000/trpc/notes.findByCriteria \
  -H "authorization: Bearer $TOKEN" \
  --data-urlencode 'input={"filters":[{"field":"title","operator":"contains","value":"Hel"}],"sorts":[{"field":"createdAt","direction":"desc"}]}'

curl -N -H "authorization: Bearer $TOKEN" http://localhost:3000/trpc/notes.created
```

`notes.created` sends each note when it is created, with any transport, over
server-sent events. The `EventSource` of browsers sends no headers, so a client
needs [one that does](https://trpc.io/docs/client/links/httpSubscriptionLink#custom-headers-through-ponyfill).
The subscription ends with a 401 when the token expires, and in any case after 15
minutes: subscribe again with a new token. **It only gets the notes created in its own replica**: with
more than one, a client misses the notes created in the others. Neither does it
send the ones created while a client was disconnected: load the list again after
a reconnection.

<!-- setup:end -->

`TrpcModule.forRoot` in `app.module.ts` sets the limits: 10 calls in one batch
(over it, none runs) and 5 open subscriptions for each IP address, which every
client shares [behind a proxy](#behind-a-proxy) that the app does not trust. A
batch counts as one request for the [rate limit](#rate-limit).

A TypeScript client<!-- setup:if web-trpc -->, such as the web app,<!-- setup:end --> takes the types from here, with nothing to generate. The build
compiles `src/app-router.constants.ts`, and the package exports only the type of
that file:

```ts
import type { AppRouter } from "@repo/api";
```

Build the api before you check the types of a client. A new router goes in
`APP_ROUTER`, its key being its name in the client. Build each procedure with
`trpc` of `@jsisques/nestjs-kit/trpc`.

<!-- setup:end -->

<!-- setup:if grpc -->

### gRPC

The service `notes.v1.NotesService`, on port `GRPC_PORT`, in the same process as
HTTP. Its contract is
[`notes.proto`](../../packages/contracts/proto/notes/v1/notes.proto):

| Method                | What it does                                  |
| --------------------- | --------------------------------------------- |
| `CreateNote`          | Creates a note and answers its `id`           |
| `UpdateNote`          | Changes the fields of a note that are sent    |
| `DeleteNote`          | Deletes a note and answers its `id`           |
| `FindNotesByCriteria` | A page of notes, with filters, sorts and page |
| `WatchCreatedNotes`   | A stream with each note created from now on   |

With [grpcurl](https://github.com/fullstorydev/grpcurl), from the repository
root:

```sh
grpcurl -plaintext -import-path packages/contracts/proto -proto notes/v1/notes.proto \
  -H "authorization: Bearer $TOKEN" \
  -d '{"title":"Hello","content":"First note"}' \
  localhost:50051 notes.v1.NotesService/CreateNote

grpcurl -plaintext -import-path packages/contracts/proto -proto notes/v1/notes.proto \
  -H "authorization: Bearer $TOKEN" \
  -d '{"filters":[{"field":"title","operator":"FILTER_OPERATOR_CONTAINS","values":["Hel"]}],"sorts":[{"field":"createdAt","direction":"SORT_DIRECTION_DESC"}],"pagination":{"page":1,"pageSize":10}}' \
  localhost:50051 notes.v1.NotesService/FindNotesByCriteria
```

- **Authentication:** each call sends its [access token](#authentication) as
  `authorization: Bearer <token>` in its metadata, and needs the same
  [permission](#permissions) of its operation. The health and reflection services need
  none.
- **Values:** `values` is a list for `FILTER_OPERATOR_IN`, and has exactly one
  value for the other operators. A text that is not sent is an empty one, except
  in `UpdateNote`, where its field does not change. A `page` or `pageSize` that
  is not sent takes its default.
- **Errors:** the gRPC code of the HTTP status of the error, such as `INVALID_ARGUMENT` for
  400, with `grpc-status-details-bin`: the `code` of the error is the `reason` of an
  `ErrorInfo`, and an invalid request names each wrong field in a `BadRequest`.
- **Stream:** `WatchCreatedNotes` gets the notes created with any transport,
  and ends with `UNAUTHENTICATED` when its token expires.
  **It only gets those created in its own replica**, and none of the ones created
  while the client was disconnected. Each user can have 5 streams open in each
  replica, over all of its connections: one more ends in `RESOURCE_EXHAUSTED`,
  and the open ones go on. A connection can have 100 calls open at once, streams
  included.
- **Health:** the port serves `grpc.health.v1.Health`, which says `NOT_SERVING`
  while the database does not answer or the app is stopping.
- **Reflection:** with `GRPC_REFLECTION=true`, `grpcurl -plaintext localhost:50051 list`
  works with no `.proto`. It is off by default, and needs no credentials: keep
  it off in a public environment.
- **Shutdown:** on SIGTERM the port takes no new calls, and the ones in progress
  have 5 seconds to finish. An open stream never ends by itself, so it holds the
  stop for those 5 seconds.

> **The port is plain text**, which would send tokens in the clear. Do not
> publish it without TLS in front of it.

The build of [`@repo/contracts`](../../packages/contracts/) exports the package
name, the path of the `.proto` and the options of the loader, in
`@repo/contracts/notes`, so that the server and every client load it in the same
way. The types of TypeScript are generated from the `.proto` in
`packages/contracts/src/generated/`. After you change a `.proto`, write them
again from the root and commit what changes:

```sh
pnpm run proto
```

CI fails when they are out of date. Do not edit them by hand. Change the
contract only in ways that old clients still read: add fields with new numbers,
and do not change or reuse one.

<!-- setup:end -->

## Authentication

The app stores no users or passwords. Users sign in at an
[OpenID Connect](https://openid.net/developers/how-connect-works/) provider, and
each request carries its access token in `Authorization: Bearer <token>`<!-- setup:if grpc -->, and over gRPC in the `authorization` metadata<!-- setup:end -->. The
token has to be a JWT:

- signed with a key that the provider publishes in its `jwks_uri`,
- with `iss` equal to `AUTH_ISSUER` and `AUTH_AUDIENCE` in `aud`,
- with `sub`, which is the `userId`, and `exp`,
- with a `kid` if the provider publishes several keys.

The app finds the rest in the discovery document of the issuer.

| Answer | When                                                                              |
| ------ | --------------------------------------------------------------------------------- |
| 401    | No token, or one that is not valid                                                |
| 403    | A valid token without the permission of the operation                             |
| 503    | The provider does not answer (`PROVIDER_UNAVAILABLE`): the user may well be valid |

<!-- setup:if graphql -->

Over GraphQL the HTTP status is 200, and the error has that `status` in its
`extensions`. GraphQL operations that run no resolver, such as `{ __typename }`, need no token.

<!-- setup:end -->
<!-- setup:if mcp -->

Over MCP, a missing permission is a failed call of the tool.

<!-- setup:end -->
<!-- setup:if grpc -->

Over gRPC, the three answers are `UNAUTHENTICATED`, `PERMISSION_DENIED` and
`UNAVAILABLE`.

<!-- setup:end -->

The app checks the keys of the provider every 10 minutes. If the provider does not
answer, it keeps the ones that it has, so the tokens that people already have still
work, but not in a replica that has just started.<!-- setup:if web --> Nor does signing in or renewing.<!-- setup:end --> It waits 5
seconds at most. The keys have to be on https, as the issuer. With a key that it does
not know, it asks again at most every 30 seconds: a token signed with a new key
can get 401 for that long.

### Local provider

[`docker-compose.yml`](docker-compose.yml) runs
[`mock-oauth2-server`](https://github.com/navikt/mock-oauth2-server) on
`http://localhost:8090/default`, for development<!-- setup:if web --> and the [tests in a browser](../e2e/README.md)<!-- setup:end -->. **It lets anyone sign in as anyone.**

In its sign in page, type any user, which becomes `sub`. <!-- setup:if notes -->It gets every [permission](#permissions); the user `reader` only gets `notes.read`. <!-- setup:end -->In the
claims field you can add others as JSON, such as `{ "tenant_id": "acme" }`. It
cannot change the ones of the compose file.

To call the API<!-- setup:if web --> without the web app<!-- setup:end -->, ask it for a token:

```sh
curl -s http://localhost:8090/default/token -d grant_type=password \
  -d username=me -d password=any -d scope=openid -d client_id=me -d client_secret=any
```

It keeps its refresh tokens in memory, so restarting it signs everyone out.

### Claims

The permissions come from the claim `AUTH_PERMISSIONS_CLAIM`, as a list or as a
text separated by spaces. The tenant comes from `AUTH_TENANT_CLAIM`, a text, and
is `null` without it. A claim name is looked up as it is, so it can have dots
(`https://app.example/roles`), and else as a path (`realm_access.roles`).

| Provider           | Permissions claim                   | Tenant claim     | Also needed                                                                                        |
| ------------------ | ----------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------- |
| Auth0              | `scope`, or `permissions` with RBAC | `org_id`         | `AUTH_ISSUER` ends in `/`<!-- setup:if web -->; the API allows offline access<!-- setup:end -->    |
| Keycloak           | `scope`, or `realm_access.roles`    | one that you map | A mapper that adds `AUTH_AUDIENCE` to `aud`                                                        |
| Microsoft Entra ID | `scp`, or `roles`                   | `tid`            | The v2.0 issuer and tokens<!-- setup:if web -->; your API scopes in `AUTH_SCOPE`<!-- setup:end --> |

Check the names in a token of your provider: they depend on how you set it up.

Give the API an audience of its own, different from the id of any client<!-- setup:if web -->, such as `AUTH_CLIENT_ID`<!-- setup:end -->. If they are
equal, the API also accepts the ID tokens of the client. The local provider does it:
its ID tokens have both audiences.

### Permissions

<!-- setup:if notes -->

| Permission           | Operations                                                                                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `notes.read`         | List notes<!-- setup:if trpc -->, and the `notes.created` subscription<!-- setup:end --><!-- setup:if grpc -->, and the `WatchCreatedNotes` stream<!-- setup:end --> |
| `notes.write`        | Create, update and delete a note                                                                                                                                     |
| `note-reports.write` | Ask for a [report](#jobs) <!-- setup:if jobs -->                                                                                                                     |

<!-- setup:end -->

Each context declares its own permissions in `application/constants/`.

### Protect a new endpoint

A new endpoint of any transport needs a token with nothing to declare. To also
ask for a permission:

```ts
// setup:if rest|graphql|grpc
// On the method that handles the request
@RequirePermissions(ORDER_PERMISSIONS.write) // @jsisques/nestjs-kit/auth
@Post() // setup:if rest
create() {}
// setup:end
// setup:if mcp
// MCP tool, on the class
@RequirePermissions(ORDER_PERMISSIONS.write)
@McpTool()
export class OrderCreateTool {}
// setup:end
// setup:if trpc
// tRPC, before `.input()`, so a user without it learns nothing about the input
create: trpc.procedure
  .use(requirePermissions(ORDER_PERMISSIONS.write)) // @jsisques/nestjs-kit/trpc
  .input(orderCreateSchema)
  .mutation(/* ... */),
// setup:end
```

<!-- setup:if mcp -->

An MCP tool with no permission is open to any user with a token.

<!-- setup:end -->

`@Public()`<!-- setup:if trpc -->, or `trpc.publicProcedure`,<!-- setup:end --> lets in anyone.<!-- setup:if rest --> In a REST controller, add also `@ApiBearerAuth()` and the errors 401, 403 and 503 to `@ApiProblems`, for the [OpenAPI document](#openapi-document).<!-- setup:end -->

<!-- setup:if trpc|grpc -->

Some calls outlive their token, such as <!-- setup:if trpc -->a tRPC subscription<!-- setup:end --><!-- setup:if trpc&grpc --> or <!-- setup:end --><!-- setup:if grpc -->a gRPC stream<!-- setup:end -->: end them with
`RequestGrants.expiry()` of `src/core/auth/`.

<!-- setup:if notes -->

The notes do it in <!-- setup:if trpc -->`NoteRouter`<!-- setup:end --><!-- setup:if trpc&grpc --> and <!-- setup:end --><!-- setup:if grpc -->`NoteGrpcController`<!-- setup:end -->.

<!-- setup:end -->

<!-- setup:end -->

Handlers of commands, queries and events read who calls from the execution
context:

```ts
import { currentExecutionContext } from "@jsisques/ddd-kit/application";

const { userId, tenantId } = currentExecutionContext()!;
```

<!-- setup:if web -->

### Session endpoints

The web app signs in through the api, which is the client of the provider and
keeps the refresh token in a cookie that JavaScript cannot read. They are public,
REST only, and only `POST`:

| Endpoint                      | Body              | Answer                                                          |
| ----------------------------- | ----------------- | --------------------------------------------------------------- |
| `POST /v1/auth/authorization` |                   | `{ url }`: where to send the user                               |
| `POST /v1/auth/sign-in`       | `{ code, state }` | `{ accessToken }`, and the refresh cookie                       |
| `POST /v1/auth/refresh`       |                   | `{ accessToken }`. 401 ends the session, and deletes its cookie |
| `POST /v1/auth/sign-out`      |                   | 204: revokes the refresh token, if it can, and deletes it       |

- The `Origin` of the request has to be the one of `AUTH_REDIRECT_URI`, else 403.
- A sign in that is not valid answers 401. It has 10 minutes to finish.
- The cookies are `HttpOnly`, `SameSite=Strict` and `Secure` (unless the web app
  is on http), with `Path=/api/v1/auth`: the path that the browser sees, through
  the `/api` of the web app. The refresh one ends with the browser session.
- Register `AUTH_REDIRECT_URI` in the provider, and let its client use the
  authorization code with PKCE, and refresh tokens.
- **Signing out does not close the session that the browser has in the
  provider**: the next sign in may not ask for a password.

<!-- setup:end -->

<!-- setup:if events -->

## Integration events

A **domain event**<!-- setup:if notes -->, such as `NoteCreatedEvent`,<!-- setup:end --> is what happened inside a
context, told in the terms of its model. It changes when the model does, and the
context that records it is the only one that should know it. An **integration
event** is what a context promises to the others, and to other applications: a
name, a version and a payload checked by a schema. It has only what they need<!-- setup:if notes -->: `note.created` has no content, since adding a field later is easier than removing one<!-- setup:end -->.

<!-- setup:if notes -->

The example goes from a command of `notes` to a line in `activity`:

```text
note-create command  saves the note and appends note.created to the outbox,
                     in one transaction
relay                reads the outbox and sends each event to the queue `api`
consumer             takes it, checks the payload with the contract and
                     dispatches activity-record
```

<!-- setup:end -->

A command appends to the `outbox_messages` table, so what it saves and its event are
stored together or not at all, and nothing is lost if the process dies or Redis
is down. The relay and the consumer of
[nestjs-kit](https://github.com/JSisques/nestjs-kit#messaging) run inside the
app, set in `MessagingModule.forRoot` in `core.module.ts`. A delivered event
leaves the outbox.

### Add an event

1. Declare its contract in the context that publishes it, in
   `application/integration-events/<name>/<name>.integration-event.ts`<!-- setup:if notes -->, as [`note-created`](src/contexts/notes/application/integration-events/note-created/note-created.integration-event.ts)<!-- setup:end -->.
   It only imports packages.
2. In the command, inject `OUTBOX` and append it after you save the aggregate<!-- setup:if notes -->, as `note-create.handler.ts` does<!-- setup:end -->. Not in a handler of the domain event: it runs
   after the commit, and `append` needs the transaction.

### Add a consumer

Put it in the context that reacts, in
`transport/bullmq/consumers/<name>/<name>.consumer.ts`, mark it with
`@IntegrationEventHandler(contract)` and list it in the providers of its module.
It may import the contract of the other context, and nothing else of it. It only
turns the event into a command<!-- setup:if notes -->, as [`note-created.consumer.ts`](src/contexts/activity/transport/bullmq/consumers/note-created/note-created.consumer.ts)<!-- setup:end -->.

- **The command must be safe to repeat.** Delivery is at least once. The inbox
  drops an event that it has already seen, but a process that dies after the
  command and before the inbox records it handles the event again.
  One way is to use the `eventId` as the id of what the command creates, and to reject
  one that is there<!-- setup:if notes -->, as `activity-record` does: the consumer takes that exception as done<!-- setup:end -->.
- **Events have no order guaranteed.**
- **Deploy the consumer of a new event in every replica before you publish it.** All
  of them read the same queue, and one that does not have the handler yet skips the
  event, which is lost.
- **One event name has one handler in the app.** A second one stops the start. To
  do two things, dispatch two commands from it, each one safe to repeat.

### A new version of a contract

Adding an optional field, or one that nobody has to read, keeps the version. For
a change that breaks who reads it, declare a new contract with the next
`version`, and give both to the same handler,
`@IntegrationEventHandler(contractV1, contractV2)`. Deploy the handler first, in
every replica and application, and only then publish the new version: an event
with a version that the handler does not have ends in the dead letters. Remove
the old one when none of its events is left.

### Add another application

This application publishes to the queues of `relay.queues` and listens to the one
of `consumer.queue`, both `api`. Every event goes to every queue of
`relay.queues`, so **to send events to another application, add its queue
there**, such as `relay: { queues: ["api", "billing"] }`, and give that
application `consumer: { queue: "billing" }` and an inbox table of its own: with the one of
the api, it would drop the events that the api has already handled. It
skips the events that it has no handler for. Applications that share a Redis need
different queue names.

### Dead letters

An event whose payload does not match its contract, or whose handler fails 3
times, is stored in the `dead_letter_messages` table with its last error. Nothing
sends it again, so watch that table. Watch also the failed jobs of the queue in
BullMQ: a message that is not an event, or that kills its process more than once,
stays there. After you fix the cause, replay it from a
provider or a script of the app, with `DEAD_LETTER_QUEUE` and `MESSAGE_CONSUMER`
of `@jsisques/nestjs-kit/messaging`:

```ts
for (const entry of await deadLetters.readAll()) {
  await consumer.deliver(entry.event);
  await deadLetters.remove(entry.id);
}
```

Keep that order: a failure between the two handles the event twice instead of
losing it. A payload that does not match the contract fails again: fix the
contract, or remove the entry.

### When Redis is down

The app starts and keeps answering. The events wait in the outbox, and they are
sent when Redis is back, which can take some seconds. The log only says
`Redis error` at the start of the outage, and the same happens with a `REDIS_URL`
that points to the wrong place, so **watch the age of the oldest row**, in
`appended_at` of `outbox_messages`.

Redis must have `maxmemory-policy noeviction`: with another policy it can delete
messages. It must also write each one to disk before it accepts it, with
`appendonly yes` and `appendfsync always`: a delivered event is no longer in the
outbox, and with the default it can lose the last second.

### The inbox grows

It has one row for each event handled, and **nothing deletes them: your project
has to schedule it**. `prune` of `INBOX` deletes the ones processed before a
date. Keep them for longer than an event can be delivered again:

```ts
const days = 24 * 60 * 60 * 1000;
await inbox.prune(new Date(Date.now() - 30 * days));
```

<!-- setup:end -->

<!-- setup:if jobs -->

## Jobs

The api asks the [worker](../worker/README.md) to do something outside the
request. The example is a report with the number of notes:

```sh
curl -X POST -H "authorization: Bearer $TOKEN" http://localhost:3000/v1/notes/reports
# {"jobId":"0199..."}
```

- **202:** the job is in the queue. The worker builds the report when it takes it,
  also if it is stopped now, and stores it in `note_report` with that id. The api
  has no endpoint to read it.
- **503:** the api could not confirm that the job is in the queue: Redis is down,
  or did not answer in 2 seconds. The `code` is `JOB_NOT_PUBLISHED`. It answers
  without waiting for Redis to be back. If Redis stopped answering in the middle,
  the job may still run later.

The jobs run on the
[jobs module of nestjs-kit](https://github.com/JSisques/nestjs-kit#jobs), set in
`JobsModule.forRootAsync` in `core.module.ts`. The queue, the name of the job and
the schema of its data are in [`@repo/contracts`](../../packages/contracts/),
which both apps import. A command asks for the job through a port of
`application/`, and its adapter, in `infrastructure/messaging/bullmq/`, only turns
it into the data of the contract and publishes it with `JOB_PUBLISHER`, with 3
attempts. To add another job, follow `src/contexts/note-reports/` and, in the
worker, [its consumer](../worker/README.md#add-a-job-that-something-else-enqueues).
In unit tests, use the `InMemoryJobPublisher` of `@jsisques/ddd-kit/infrastructure`.

<!-- setup:if events -->

### A job or an integration event

- **A job** is an order: the api asks the worker to do something, and tells the
  user if it could not ask.
- **An integration event** is a fact: something already happened, and it must not
  be lost. It goes through the outbox: see
  [Integration events](#integration-events).

<!-- setup:end -->

A command that saves data must not also enqueue a job. Redis is not part of the
database transaction, so one of the two could fail alone.<!-- setup:if events --> That case needs the integration event.<!-- setup:end -->

<!-- setup:end -->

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
| `rpc_server_call_duration`                             | Seconds of each gRPC call, by method and status code <!-- setup:if grpc -->  |
| `bus_message_duration`, `bus_message_total`            | Milliseconds and number of commands, queries and events, by name and outcome |
| `process_cpu_time_total`, `process_memory_usage`       | CPU seconds and resident memory, in bytes                                    |
| `v8js_memory_heap_used`, `nodejs_eventloop_time_total` | Heap in use, in bytes, and seconds of the event loop, active or idle         |

<!-- setup:if graphql|mcp|trpc -->

A transport can have one route for all its operations: tell them apart by the
name of the command or query.

<!-- setup:end -->
<!-- setup:if graphql|mcp -->

An error of <!-- setup:if graphql -->GraphQL<!-- setup:end --><!-- setup:if graphql&mcp --> or <!-- setup:end --><!-- setup:if mcp -->MCP<!-- setup:end --> may answer 200: when a
command or query fails, it is in `bus_message_total{outcome="error"}`.

<!-- setup:end -->

No label has ids, tokens or the data of a request. Keep it so in your own metrics,
which you record by injecting `METRICS` of `@jsisques/nestjs-kit/cqrs`. Without
`METRICS_TOKEN` nothing provides it, so add `@Optional()`.

Each replica has its own metrics, which start from zero with it, so Prometheus
has to read them all. To send them elsewhere too, such as an OTLP collector, pass
[`readers`](https://github.com/JSisques/nestjs-kit#other-destinations) to
`MetricsModule.forRoot` in `core.module.ts`.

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
  OrderCreateHandler
    pg.query:BEGIN
    pg.query:INSERT
    pg.query:COMMIT
```

<!-- setup:if grpc -->

A [gRPC](#grpc) call gives a trace too, whose first span is
`grpc.notes.v1.NotesService/CreateNote`. The span of a call whose deadline passes
is lost, a cancelled stream has the status 0, and a call over the rate limit has
no span: read those in `rpc_server_call_duration`. The calls of the health
service have spans.

<!-- setup:end -->

<!-- setup:if jobs -->

A [job](#jobs) continues the trace of the request that asked for it in the worker,
if [its traces](../worker/README.md#traces) are on too.

<!-- setup:end -->

The value is the base URL of any destination that takes OTLP over HTTP, such as a
collector: the app adds `/v1/traces`. If it needs a credential, set
`OTEL_EXPORTER_OTLP_HEADERS`, such as `authorization=Bearer%20...`. To keep only
some of the traces, use
[`OTEL_TRACES_SAMPLER`](https://opentelemetry.io/docs/languages/sdk-configuration/general/).

Entries of the [logs](#logs) written inside a trace have its `trace_id`. Go from
the `x-correlation-id` of an answer to its logs, and from them to the trace.

No trace has bodies, <!-- setup:if grpc -->gRPC messages or metadata, <!-- setup:end -->tokens, the query string of the URL or the values of the SQL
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
the service `api`.<!-- setup:if jobs --> For the jobs, start the worker with the same variable.<!-- setup:end --> To stop
only Jaeger:

```sh
docker compose -f apps/api/docker-compose.yml rm -sf jaeger
```

## Structure

```text
src/
  main.ts, seed.ts, app.module.ts
  app-router.constants.ts   the routers of tRPC # setup:if trpc
  core/         what the kits do not cover: config, clock, database, tracing,
                authentication, HTTP setup, page sizes and the command that
                adds the example data
    core.module.ts      the technical setup of the app
    session/            the session of the web app # setup:if web
    grpc/               the setup of gRPC # setup:if grpc
    graphql/            the root GraphQL query # setup:if graphql
  contexts/
    contexts.module.ts  the list of the contexts
# setup:if notes
    notes/      the example bounded context
      domain/          aggregate and its builder, value objects, events,
                       exception, view model, repository ports
      application/     note-create, note-update and note-delete commands,
                       note-find-by-criteria query, assert-note-exists service
                       note-created integration event # setup:if events
      infrastructure/  MikroORM entity, mapper, write and read repositories
      transport/       one folder for each transport
      notes.module.ts, notes.seed.ts
# setup:end
# setup:if events&notes
    activity/   example context that listens to notes
      domain/          aggregate and its builder, value object, exception,
                       repository port
      application/     activity-record command
      infrastructure/  MikroORM entity, mapper, write repository
      transport/       bullmq
# setup:end
test/           end-to-end specs
```

The layers and file names are enforced by lint: `domain` depends on nothing,
`application` on `domain`, and `infrastructure` and `transport` on both, never
on each other. Transports only use the bus ports.

An aggregate is only built by its builder, and lint enforces it: handlers and
mappers inject the builder factory. `create()` builds nothing, it only records
the creation event, so a mapper does not call it.

A domain event carries plain values, always in `data`. Its class has only its
`EVENT_NAME`, with no constructor, and the aggregate records it with
`this.record(OrderUpdatedEvent, this.toPrimitives())`, which fills in the id, type
and version of the aggregate and the time. The `aggregateType` is the name of the
aggregate class, so a bundler must not minify the class names. Lint enforces the
shape of events.

Each transport declares its own response DTOs<!-- setup:if grpc -->, and in gRPC they are the types generated from the `.proto`<!-- setup:end -->.<!-- setup:if rest|mcp|trpc|grpc --> A mapper writes them field by field.<!-- setup:end --><!-- setup:if graphql --> In GraphQL the `@Field` declarations write them.<!-- setup:end --> A new field in
the view model reaches an API only when someone adds it there, and each API can
answer something different<!-- setup:if mcp -->: every field costs tokens to the model that reads MCP, for example<!-- setup:end -->.

Handlers are marked with `@CommandHandler`, `@QueryHandler` or `@EventHandler`<!-- setup:if mcp -->, and MCP tools with `@McpTool()`<!-- setup:end -->.<!-- setup:if trpc --> The tRPC router of a context is a provider with a `router`.<!-- setup:end --> A command runs in one database transaction, and
its domain events are published after the commit.

Inside `src/`, only `./` is relative: modules of other folders are imported with
`@/`, the alias of `src/`. The build rewrites it to relative paths, and lint
rejects `../`.

`app.module.ts` only joins the modules, and `src/core/` never imports
`src/contexts/`.<!-- setup:if trpc --> `TrpcModule` is there because it needs the routers of the contexts.<!-- setup:end -->

Every module declares its groups as constants, and `@Module` only spreads them.
Lint enforces it, with a closed list of names, such as `COMMAND_HANDLERS`
or `INFRASTRUCTURE_REPOSITORIES`. Each transport has its own
constants, so it can be removed alone. A module looks like this:

```ts
const COMMAND_HANDLERS = [OrderCreateHandler];

// setup:if rest
const REST_CONTROLLERS = [OrderController];
const REST_PROVIDERS = [OrderRestMapper];

// setup:end
@Module({
  controllers: [...REST_CONTROLLERS], // setup:if rest
  providers: [
    ...COMMAND_HANDLERS,
    ...REST_PROVIDERS, // setup:if rest
  ],
})
export class OrdersModule {}
```

## Add a context

From the root:

```sh
pnpm gen:context
```

It asks for the names, the fields, the operations and the transports<!-- setup:if web -->, and whether to create the context in the web app too<!-- setup:end -->. It creates the context<!-- setup:if notes -->, following `notes`,<!-- setup:end -->
with its specs and end-to-end tests, and adds it to the lists that need
it. The answers can also be
[arguments](../../packages/context-generator/README.md#arguments).

It then prints what is left. The first step is its migration: run
`pnpm --filter @repo/api db:migration:create`, read what it generates and apply it.

It does not write [example data](#example-data)<!-- setup:if events -->, integration events<!-- setup:end --><!-- setup:if grpc -->, gRPC<!-- setup:end -->. It also only creates contexts: to add a field, an operation or a transport to one, follow
the steps below.

### Add a context by hand

1. Create `src/contexts/<name>/` with the folders above<!-- setup:if notes -->, following `notes`<!-- setup:end -->. Each
   artifact has its own folder, `<kind>/<name>/<name>.<suffix>.ts`; lint says
   which ones need a spec. Use cases start with the entity: `order-create`, not
   `create-order`. The class of a value object ends in `ValueObject`:
   `OrderTitleValueObject`, in `order-title.vo.ts`. The other names come from the
   file too, and tokens end in `_TOKEN`: `ORDER_READ_REPOSITORY_TOKEN`, in
   `order-read.repository.ts`. The input of a command has plain values, its
   constructor converts them to value objects, and the handler receives those.
   Convert them with `convertFields`<!-- setup:if notes -->, as `NoteCreateCommand` does<!-- setup:end -->: the answer
   is then an `INVALID_REQUEST` with a problem for each wrong field, whose
   `pointer` is its name in the input. Give the input the names of the request.<!-- setup:if notes --> For a field that may be missing, see [`NoteUpdateCommand`](src/contexts/notes/application/commands/note-update/note-update.command.ts).<!-- setup:end -->
   No field of a command can be called `id`, which `Command` already has: an
   update calls it after its aggregate, such as `orderId`, and its input keeps `id`.
   Do not write again the fields of the aggregate: take the ones of an input from
   its primitives, and the ones of a method of the aggregate from its props, the
   only type that its file may declare. For an update, whose fields may be
   missing:

   ```ts
   // order-update.input.ts
   export type IOrderUpdateInput = Pick<IOrderPrimitives, "id"> &
     Partial<Pick<IOrderPrimitives, "title" | "content">>;

   // order.aggregate.ts
   update(changes: Partial<Pick<IOrderProps, "title" | "content">>): void {
   ```

2. Declare its `<name>.module.ts`, with [a constant for each group](#structure):
   the entities in `INFRASTRUCTURE_ENTITIES`, registered with
   `MikroOrmModule.forFeature` in `INFRASTRUCTURE_MODULES`; the handlers in
   `COMMAND_HANDLERS` and `QUERY_HANDLERS`; the repositories in
   `INFRASTRUCTURE_REPOSITORIES`; and the classes of each transport in its own,
   whose names start with the one of the transport.<!-- setup:if trpc --> List each tRPC router in `src/app-router.constants.ts`.<!-- setup:end --><!-- setup:if grpc --> A gRPC controller goes in `GRPC_CONTROLLERS`, and its service in a `.proto` of `packages/contracts/proto/`, which [`configureGrpc`](src/core/grpc/configure-grpc.ts) has to load and the `proto` script of the package to name.<!-- setup:end --> Declare the HTTP status of its exception
   codes with `HttpErrorsModule.forFeature`<!-- setup:if notes -->, as [`notes.module.ts`](src/contexts/notes/notes.module.ts)<!-- setup:end -->. A write repository
   extends `MikroOrmWriteRepository`, and a read one `MikroOrmReadRepository`.
   Every list declares its `defaultPageSize` and `maxPageSize` in each transport;
   without them it does not compile. Use `DEFAULT_PAGE_SIZE` and
   `MAX_PAGE_SIZE` of `src/core/pagination/`; a context that needs other limits
   declares its own in its `application/constants/`.<!-- setup:if rest --> Describe its REST endpoints in the [OpenAPI document](#openapi-document).<!-- setup:end --><!-- setup:if graphql --> With GraphQL, write the [schema](#graphql-schema) again.<!-- setup:end -->
   The table comes from the name of the entity, which is the one of its file:
   `order-line.entity.ts`, `OrderLineEntity`, table `order_line`. Do not write
   `tableName`.
   Give its operations their [permissions](#protect-a-new-endpoint), and add them
   to the provider.
3. Add the module to `CONTEXT_MODULES`, in `src/contexts/contexts.module.ts`. If you
   want [example data](#example-data), add its `<name>.seed.ts`.
4. Run `pnpm --filter @repo/api db:migration:create`, read what it generates and
   apply it. Renaming an entity renames its table, and the generated migration
   drops the old one with its rows: rewrite it to rename the table and its
   primary key.

<!-- setup:if template -->

For a new project, run `pnpm run setup`
([README](../../packages/setup/README.md)): it removes what you do not choose.
These steps are for a project that is already running. The lines of each part are
marked `setup:if <name>` in the code; a project that ran the setup has no marks.

## Remove a transport

In a module, the constants of a transport start with its name, such as
`REST_CONTROLLERS` and `REST_PROVIDERS`: delete them, their spreads in `@Module`
and their imports.

- **REST:** the [session endpoints](#session-endpoints) of the web app are REST.
  If it signs in, keep `src/core/session/`, and with it the versioning,
  `src/core/openapi/` and the OpenAPI document. Else delete also
  `src/core/session/`, `src/core/config/session-config*`, the `setup:if web` lines of
  `core/core.module.ts` with their import, `test/session.e2e-spec.ts` and its variables
  (`AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`, `AUTH_REDIRECT_URI` and `AUTH_SCOPE`)
  in `eslint.config.mjs`, `turbo.json`, `test/setup-env.ts`,
  `infra/compose/compose.yml` and `infra/kubernetes/`.
  Then [remove the jobs](#remove-the-jobs), whose endpoint is REST.
  Then delete `transport/rest/`, the `REST` constants of `notes.module.ts`, `test/messaging.e2e-spec.ts` (it creates notes over REST),
  `test/notes-rest.e2e-spec.ts`, `test/shutdown.e2e-spec.ts`,
  `test/notes-traces.e2e-spec.ts` with `test/traced-process.ts`,
  `test/notes-trpc-rest.e2e-spec.ts` and `test/notes-grpc-rest.e2e-spec.ts`. Delete the versioning too: the `setup:if versioned`
  lines of `core/http/configure-app.ts` with their import,
  `core/http/version-neutral.ts`, and `versionNeutral` in `core/core.module.ts`
  and `app.module.ts`, leaving the modules that it wraps. Health and the
  problem details stay.
  Delete also the OpenAPI document: `openapi.json`, `src/openapi.ts`,
  `src/core/openapi/`, `src/core/http/rest-versioning.constants.ts`,
  `test/openapi.e2e-spec.ts`, the `openapi` script of `package.json` and the
  `openapi` task of `turbo.json`. In the rest of the repository, delete the
  `openapi` script and task of the root, its step in `.github/workflows/ci.yml`,
  its two lines of `.prettierignore` and `@scarf/scarf` in `pnpm-workspace.yaml`, and
  [remove REST from the web app](../web/README.md#remove-rest).
- **GraphQL:** delete `transport/graphql/`, `src/core/graphql/`, the `GRAPHQL`
  constant of `notes.module.ts`, the `setup:if graphql` lines of `core/core.module.ts` and
  `core/http/configure-app.ts` with their imports, and
  `test/notes-graphql.e2e-spec.ts`. Delete also the schema: `schema.graphql`,
  `src/graphql-schema.ts`, `test/graphql-schema.e2e-spec.ts`, the `graphql` script
  of `package.json` and the `graphql` task of `turbo.json`. In the rest of the
  repository, delete the `graphql` script and task of the root, its step in
  `.github/workflows/ci.yml`, its two lines of `.prettierignore`, and
  [remove GraphQL from the web app](../web/README.md#remove-graphql).
- **MCP:** delete `transport/mcp/`, the `MCP` constants of `notes.module.ts` and
  `core/auth/authentication.module.ts`, the `setup:if mcp` lines of `core/core.module.ts`
  with their imports, and `test/notes-mcp.e2e-spec.ts`.
- **tRPC:** delete `transport/trpc/`, `src/app-router.constants.ts`, the `TRPC`
  constant of `notes.module.ts` and the `setup:if trpc` lines of `app.module.ts`, with
  their imports (keep `AuthenticationModule` in `CORE_MODULES` of
  `notes.module.ts` and `expiry` of `src/core/auth/request-grants.ts` while gRPC
  stays), the `test/notes-trpc*.e2e-spec.ts` files and `exports`
  in `package.json`. A client that imports `AppRouter` stops compiling.
- **gRPC:** delete `transport/grpc/`, `src/core/grpc/`, the `GRPC` constants of
  `notes.module.ts`, the `setup:if grpc` lines of `main.ts`, `core/tracing/start-tracing.ts`,
  `core/config/load-config.ts`, its spec and `turbo.json`, with their imports,
  and `core/config/grpc-reflection*`. If tRPC is gone too, delete
  `AuthenticationModule` from `CORE_MODULES` of `notes.module.ts` and `expiry` of
  `src/core/auth/request-grants.ts`. In the tests, delete
  `test/notes-grpc*.e2e-spec.ts`, `test/grpc-app.ts`, `test/database-proxy.ts`
  and the `setup:if grpc` lines and cases of `test/traced-process.ts`,
  `test/rate-limit.e2e-spec.ts`, `test/notes-metrics.e2e-spec.ts` and
  `test/notes-traces.e2e-spec.ts`. In `packages/contracts`, delete `proto/`,
  `src/notes/`, `src/generated/`, `./notes` of `exports`, `proto` of `files`,
  the `proto` script, the ignore of `eslint.config.mjs`, the `@grpc/*` and
  `@types/node` dependencies and `node` in `types` of `tsconfig.json`; if you
  also [removed the jobs](#remove-the-jobs), delete the whole package and
  `@repo/contracts` of the api. In the rest of the repository, delete the
  `proto` script and task of the root, its step in `.github/workflows/ci.yml`,
  its line of `.prettierignore`, `50051` in `EXPOSE` of the `Dockerfile`, and the
  `setup:if grpc` lines of `infra/compose/compose.yml` and of
  `infra/kubernetes/base/api.yaml`, of the example of the environment
  variables, of the READMEs and of `AGENTS.md`, which names the `.proto` files.

In `test/security-headers.e2e-spec.ts`, `test/rate-limit.e2e-spec.ts`,
`test/authentication.e2e-spec.ts` and `test/notes-metrics.e2e-spec.ts`, delete
the cases of that transport too. Then
remove the dependencies nothing else imports from `package.json`.

The [generator](../../packages/context-generator/README.md) stops offering that
transport. Take it out of its arguments in the `generator` job of
`.github/workflows/ci.yml`.

## Remove messaging

This removes the integration events and the `activity` context, which only exists
to receive them. `notes` stays. The jobs also need Redis: if you remove them too,
delete then [what both share](#what-the-messages-and-the-jobs-share).

1. If the app is already deployed, first let it deliver what is pending:
   `outbox_messages` and the queue must be empty, and check
   `dead_letter_messages`. Step 6 drops those tables, and the old version cannot
   create notes without them: stop it before you apply that migration.
2. Delete:
   - `src/contexts/activity/`
   - `src/contexts/notes/application/integration-events/`
   - `src/core/database/messaging-entities.constants.ts`
   - `test/messaging.e2e-spec.ts`
   - `dist/`
3. In `src/contexts/contexts.module.ts`, delete `ActivityModule` with its import. In
   `src/core/core.module.ts`, delete the `setup:if events` lines: the import of
   `MessagingModule`, `redisUrl` and `MessagingModule.forRoot`. The jobs use
   `resolveRedisUrl` too: keep its import while you have them.
4. Take the entities out of MikroORM: in `src/core/database/database.module.ts`,
   delete the `MESSAGING_ENTITIES` import and the `entities` line. In
   `src/core/database/mikro-orm.config.ts`, delete its import and
   `...MESSAGING_ENTITIES` in `entities` and `entitiesTs`.
5. In `note-create.handler.ts`, delete the `outbox` of the constructor and
   everything after `save` up to `return`, with the imports
   `generateIntegrationEvent`, `IOutbox`, `OUTBOX` and `noteCreatedContract`. In
   `note-create.handler.spec.ts`, delete the `outbox` stub, `appended`, `calls`,
   the test of the integration event and their imports.
6. Create the migration that drops the four tables, and apply it. Do it also in a
   new project, and never delete or edit a migration that was already applied:

   ```sh
   pnpm --filter @repo/api db:migration:create
   pnpm --filter @repo/api db:migrate
   ```

7. Delete what the READMEs say about the integration events.

## Remove the jobs

The integration events also need Redis. If you remove them too, delete then
[what both share](#what-the-messages-and-the-jobs-share).

1. In the api, delete `src/contexts/note-reports/` and the
   `test/note-reports*.e2e-spec.ts` files. In `test/openapi.e2e-spec.ts` and
   `test/authentication.e2e-spec.ts`, delete the cases of the report and the
   imports that only they use, and
   [write the document again](#openapi-document).
2. Delete `JobsModule.forRootAsync` from `src/core/core.module.ts` and
   `NoteReportsModule` from `src/contexts/contexts.module.ts`, with their imports. [gRPC](#grpc) also imports
   `@repo/contracts`: if you keep it, keep what `turbo.json` waits for (`^build`)
   and the dependency, and skip step 3.
3. In `turbo.json`, delete `^build` from the tasks, and remove
   `@repo/contracts` from `package.json`.
4. In the worker, delete `src/contexts/note-reports/`,
   the `test/note-reports*.e2e-spec.ts` files, the
   `NoteReportsModule` lines of `src/contexts/contexts.module.ts` and `@repo/contracts` of
   `package.json`.
5. Delete `dist/` of both apps, which still has the deleted files.
6. Its table: if its migration was never applied, delete the file that creates
   `note_report` and that table from `.snapshot-worker.json`. Otherwise run
   `pnpm --filter @repo/worker db:migration:create`, which drops it.
7. Delete `packages/contracts/` and run `pnpm install`. With gRPC, keep it and
   delete only `src/note-report/`, its line of `exports` and `zod`.
8. Delete what the READMEs and `AGENTS.md` say about the jobs.

## What the messages and the jobs share

Delete it only when you have removed both. It leaves the api without Redis and
BullMQ:

- `src/core/config/redis-url.ts` and its spec, its import in `src/core/core.module.ts`,
  and `test/redis-proxy.ts`.
- The lines marked `setup:if jobs|events` in `eslint.config.mjs`, `turbo.json` and
  `test/setup-env.ts`.
- `REDIS_URL` of `api`, marked `setup:if jobs|events`, in
  `infra/compose/compose.yml`, and in `infra/kubernetes/base/api.yaml`. The `redis`
  service stays for the worker.
- `REDIS_URL` in the `openapi` and `graphql` scripts of `package.json`, with the
  comment about it in `src/openapi.ts`, and in `.env.example`.
- `bullmq` and `ioredis` in `package.json`. Keep `ioredis` if you share the
  [rate limit](#with-several-replicas) counts.

## Remove the example

The report of the [jobs](#jobs) counts the notes, so
[remove the jobs](#remove-the-jobs) too. The web app shows them: remove also
[its example](../web/README.md#remove-the-example).

The `.proto` and `src/core/grpc/` are those of the notes:
[remove gRPC](#remove-a-transport) too, or change them for your service.

1. Delete `src/contexts/notes/`, `src/contexts/activity/`, which listens to it,
   the `test/notes-*.e2e-spec.ts` files, `test/traced-process.ts` and
   `test/messaging.e2e-spec.ts`. In `test/openapi.e2e-spec.ts`,
   `test/authentication.e2e-spec.ts` and `test/session.e2e-spec.ts`, replace the
   requests to `notes` with the ones of your contexts, and its permissions also
   in `test/fake-provider.ts`.
2. Remove the `NotesModule` and `ActivityModule` lines from
   `src/contexts/contexts.module.ts`, and
   `notes` with its import from `src/app-router.constants.ts`.
3. Delete the migrations in `src/core/database/migrations/` and `dist/`, and
   leave `"tables": []` in the snapshot. Do not delete the snapshot: without it,
   MikroORM compares with the database, and the next migration would drop the
   tables of the worker. If they were already applied, recreate the local
   database with `docker compose -f apps/api/docker-compose.yml down -v`.
4. Messaging stays, with nothing to send: run
   `pnpm --filter @repo/api db:migration:create` for its tables. To remove it too,
   follow [Remove messaging](#remove-messaging).

<!-- setup:end -->
