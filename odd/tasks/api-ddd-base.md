# Feature: DDD base of the NestJS api app

Turn `apps/api` into a DDD/CQRS base built on `@jsisques/ddd-kit` and linted by `@jsisques/eslint-config`, with PostgreSQL + MikroORM, three transports (REST, GraphQL, MCP) and one minimal, removable example context.
Branch: `feat/api-ddd-base` (from `origin/main`).

## Specs

- S1 (user): "Tenemos que hacer la base de la app de nestjs, la idea es usar https://www.npmjs.com/package/@jsisques/ddd-kit?activeTab=readme y https://www.npmjs.com/package/@jsisques/eslint-config"
- S2 (user choice): example context: "Sí, uno mínimo y borrable (recomendado)" — "Un bounded context pequeño con agregado, comando, consulta, repositorio, endpoint y tests. Sirve de referencia y demuestra que kit y lint funcionan juntos."
- S3 (user correction, replaces Prisma): "Me equivoqué no quiero prisma es poco DDD por su parte, postgres me gusta"; ORM chosen: "MikroORM (recomendado)" — "Data Mapper con unit of work e identity map, los patrones clásicos de DDD." Docker compose, migrations and mappers stay.
- S4 (user choice): transports "REST (recomendado), GraphQL, MCP": "Controladores, validación de entrada, criteria por query string y errores RFC 9457." / "Resolvers con @jsisques/ddd-kit/graphql." / "Tools MCP con @jsisques/ddd-kit/mcp."
- S5 (user asked "Que recomiendas?" about buses; recommendation applied): `@nestjs/cqrs` behind the kit's `ICommandBus` / `IQueryBus` / `IEventBus` ports. Transports depend only on the ports.
- S6 (repo): root `pnpm run check` stays green and `pnpm install --frozen-lockfile` exits 0; existing `@repo/eslint-config` exports `base`, `next-js`, `react-internal` keep behaving the same.

## Design

### Versions (exact pins, repo convention)

`@jsisques/ddd-kit` 0.2.0, `@jsisques/eslint-config` 0.4.0, `@nestjs/cqrs` 12.1.3, `@nestjs/graphql` 14.3.0, `@nestjs/apollo` 14.3.0, `@apollo/server` 5.5.5, `@as-integrations/express5` 1.1.2, `graphql` 16.15.0, `@mikro-orm/core` / `postgresql` / `migrations` (and `cli` if used) 7.2.16, `@mikro-orm/nestjs` 7.1.0, `@modelcontextprotocol/sdk` 1.32.3, `zod` 4.6.7. Do not take newer majors: Apollo 6, express5 2 and graphql 17 do not fit together. Releases younger than one day go in `minimumReleaseAgeExclude` with their exact version (as the Nest ones do); install scripts go in `allowBuilds`.

### Lint (T1)

- typescript-eslint has no TS 7 support, so `packages/eslint-config` depends on `typescript` 6.0.3 for linting only; `apps/api` keeps 7.1.2.
- `packages/eslint-config/nest.js` is rewritten (its only consumer is `apps/api`): a function taking `{ root }` that composes `js.configs.recommended`, `nestjs()`, `ddd({ root })`, prettier and the turbo plugin. It must not import `base.js` (Babel parser, `only-warn`).
- Verify the rules really run: a deliberate violation (for example domain importing infrastructure, a badly named file) must fail `pnpm --filter @repo/api lint`. Remove it afterwards.
- Never disable a `jsisques` / `project-structure` rule to get green; fix the code or report it.

### App layout (enforced by lint)

- `src/main.ts`, `src/app.module.ts`
- `src/core/**` (free layout; may import core and shared only):
  - `config/`: `port.ts` moves here with its spec; a small loader validates `PORT` and `DATABASE_URL` and fails fast with a clear error. No `@nestjs/config`.
  - `buses/`: adapters of the kit ports over Nest's `CommandBus`, `QueryBus`, `EventBus`, with injection tokens. Each dispatch resolves its execution context like the kit's in-memory bus (explicit, else inherited, else fresh) and runs the handler in `runWithMessage({ context, messageId: message.id })`. The event adapter stamps `correlationId` and `causationId` from the handled message, as the kit's `stampEventEnvelopes` (not exported) does.
  - `context/`: middleware for every route that builds the context with `executionContextFromHeaders`, runs the request inside `runWithMessage({ context, messageId: null })` and answers `x-correlation-id`. REST, GraphQL and MCP then inherit it.
  - `errors/`: the single `ErrorStatusRegistry` provider; each context registers its own codes from its module.
  - `database/`: MikroORM module and options (shared by the app and the migrations), closed on shutdown; health indicator that really queries the database; `Criteria` to MikroORM `where` + `orderBy`/`limit`/`offset` translation with the same semantics as the kit's `applyCriteria` (case-sensitive `contains` with LIKE wildcards escaped, AND of filters, nulls last). Repositories must be safe under concurrent requests: never the global EntityManager outside a request context or fork.
  - `health/`: `GET /health/live` (no indicators) and `GET /health/ready` (database), through `HealthAggregator`. They replace `AppController`/`AppService` and `GET /`.
  - `graphql/`: Apollo module, in-memory code-first schema, `formatError` through `toGraphQLError`; logs the cause of 5xx.
  - `mcp/`: `POST /mcp`, stateless streamable HTTP, a new SDK `Server` per request, one shared `McpToolRegistry` that contexts register tools in; other methods answer 405 with `Allow: POST`.
- `src/shared/transport/shared/exception-filters/problem-details/`: global filter for HTTP answering `application/problem+json`; keeps the status of Nest `HttpException`s and of body-parser 4xx errors, logs 5xx, never leaks internals. GraphQL errors pass through.
- `src/contexts/notes/` (example): `Note` (id, title 1-120, content 0-10000, createdAt, version), `NoteCreatedEvent`, `CreateNoteCommand`, `FindNotesQuery`, write and read MikroORM repositories (`note-write-mikro-orm`, `note-read-mikro-orm`), a persistence entity separate from the aggregate (never ORM metadata in domain), mappers, view model, and transports `POST /notes`, `GET /notes`, GraphQL `createNote` / `notes`, MCP tools `create-note` / `find-notes`. Default page size 20, maximum 100. Allowed fields are enforced in the query handler, so every transport shares the rule.
- Query handlers use the `@nestjs/cqrs` `IQueryHandler<Q, PaginatedResult<V>>` (lint needs two type arguments; the kit's takes one).
- The write repository implements optimistic locking (`VersionConflictException`, also when a concurrent write wins) and publishes events after storing, like the kit's `InMemoryWriteRepository`.

### Tooling

- `apps/api/docker-compose.yml` (PostgreSQL only), `.env.example`, committed migrations. The app never syncs the schema at startup. (Superseded: the env example file is not created, the safety policy blocks that path; the README documents the variables.)
- Scripts `db:migrate` (apply pending) and `db:migration:create`. No generated client and no `postinstall`.
- (Superseded, not authorized by the safety policy: the app reads variables from the process environment only; the e2e setup falls back to the local compose URL.) `start` and `dev` load `.env` when it exists (`node --env-file-if-exists`).
- `test` needs no database (scripts + unit); `test:e2e` runs the real app against PostgreSQL.

### Out of scope

Authentication (REST, GraphQL and MCP are open), unit of work, outbox/inbox, update/delete of notes, Swagger, CI changes. Mention authentication as pending in the README.

## Tasks

- [x] T1 (S1, S6): install the packages, rewrite the `nest` ESLint config, move the port code to core. Route: worker A.
- [x] T2 (S1, S3, S5): core: config, buses, context, errors, database, health, problem-details filter, tooling. Route: worker A.
- [x] T3 (S2, S3, S4): notes context with persistence and REST. Route: worker A, continued.
- [x] T4 (S4): GraphQL and MCP, core modules and notes transports. Route: worker A, continued.
- [x] T5 (S1-S6): READMEs, whole verification against real PostgreSQL. Route: worker A, continued + parent.
- [x] T6 (S1): move to `@jsisques/eslint-config` 0.4.1 and drop the `packageRoot` workaround in `nest.js`. Route: inline.
- [x] T7 (S3, S4): fix the defects of the independent verification (L10). Route: inline.

## Log

- L1 (user, verbatim): "Tenemos que hacer la base de la app de nestjs, la idea es usar https://www.npmjs.com/package/@jsisques/ddd-kit?activeTab=readme y https://www.npmjs.com/package/@jsisques/eslint-config"
- L2 (user answers): buses "Que recomiendas?"; example "Sí, uno mínimo y borrable (recomendado)"; persistence "PostgreSQL + Prisma"; transports "REST (recomendado), GraphQL, MCP".
- L3 (user, verbatim): "Me equivoqué no quiero prisma es poco DDD por su parte, postgres me gusta". Asked for the replacement, chose "MikroORM (recomendado)". The Prisma work in progress was stopped and removed.
- L4 (user): authorized deleting the five superseded files (`app.controller*`, `app.service`, `port*` in src). Setup script tracked in issue #29, so GraphQL and MCP must be separable modules.
- L5 (evidence): T1+T2 verified by the parent: root check exit 0, 59 unit tests; worker: e2e 25 tests on PostgreSQL, smoke 200/503/404. DDD lint rules proven to fail on deliberate violations. Commit e909328.
- L6 (evidence): T3-T5 verified by the parent on a new PostgreSQL: 116 unit and 51 e2e tests, root check exit 0. The README steps to remove REST, GraphQL, MCP and the example were run on copies: check-types, lint, tests, build and boot pass in all four. Known gap: a NUL character in a title or filter answers 500 instead of 400.
- L7 (user, verbatim): "la issue del lint está resuelta en la v0.4.1".
- L8 (evidence): with 0.4.1 and no workaround, root check exit 0, 116 unit tests; a domain import of core and a badly named file still fail lint, and a valid package import passes.
- L9 (user, verbatim): "Seis prs encadenadas". Stacked to main, in order: 1 lint and health, 2 buses, context and errors, 3 config and MikroORM, 4 notes with REST, 5 GraphQL, 6 MCP and docs.
- L10 (evidence): independent verification found, and T7 fixed: two MCP filters on the same field and operator merged into one; root `pnpm run dev` did not pass `DATABASE_URL`; requests hung when the database stopped answering; MCP ignored unknown arguments. 119 unit and 52 e2e tests pass. Left open, low: a NUL character or a date PostgreSQL rejects answers 500 instead of 400.
- L11 (evidence): native review approved slices 1 to 5. In slice 5 it required one correction: a GraphQL filter with both `value` and `values` silently dropped one; it is now rejected.
