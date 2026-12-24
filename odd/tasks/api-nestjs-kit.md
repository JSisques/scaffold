# Feature: use nestjs-kit in the api app

Replace the hand-written technical code of `apps/api` with the modules of `@jsisques/nestjs-kit` 0.2.0 and move to `@jsisques/ddd-kit` 0.6.0.
Issue: [#46](https://github.com/JSisques/scaffold/issues/46). Branch: `feat/api-nestjs-kit` (from `origin/main` e19bc71).

## Specs

- S1 (user): "Tenemos que usar en la app de nestjsel nestjs-kit nuestro"
- S2 (#46): "The api uses a ddd-kit version that nestjs-kit accepts as a peer"
- S3 (#46): "No code in `apps/api/src/core` repeats what a nestjs-kit module does". The issue names "`/context`, `/logging`, `/cqrs`, `/http`, `/health`, `/mikro-orm` and `/mcp`"; 0.2.0 also ships `/graphql`, which S3 covers.
- S4 (#46): "The existing unit and e2e tests pass, changed only where a documented difference of the kit requires it"
- S5 (repo): root `pnpm run check` and `pnpm run test` pass, `pnpm install --frozen-lockfile` exits 0, no lint rule is turned off without the user's decision.

## Design

Source of truth for the kit: `README.md` of the kit at tag v0.2.0 (`git -C ../kits/nestjs-kit show origin/main:README.md`) and the types in `node_modules`. Read the section of each module before using it.

- **Dependencies** (exact pins): `@jsisques/ddd-kit` 0.6.0, `@jsisques/nestjs-kit` 0.2.0, `pino` 10.x and `graphql-query-complexity` 2.x (peers of the modules used). Remove `@nestjs/cqrs`. Releases younger than a day go in `minimumReleaseAgeExclude` with their exact version; replace the old ddd-kit entry.
- **Module format**: the app stays CommonJS output on Node's `require(esm)`, as it already does with Nest 12 and ddd-kit. Do not migrate it to ESM unless the kit fails to load; if it does, stop and report.
- **`app.module.ts`**: `ConfigModule`, `ContextModule`, `LoggingModule.forRoot()`, `DatabaseModule`, `CqrsModule.forRoot` with `UNIT_OF_WORK_MIDDLEWARE` for commands and `ENTITY_MANAGER_MIDDLEWARE` for queries and events, `HttpErrorsModule.forRoot()`, `HealthModule.forRoot()`, `ClockModule`, then GraphQL, MCP and notes. Keep the transports removable by their comment groups.
- **`main.ts`**: `bufferLogs: true` and `app.useLogger(app.get(NestPinoLogger))`. Keep shutdown hooks and `reflect-metadata`.
- **Deleted**: `core/buses`, `core/context`, `core/errors`, `core/health`, `core/mcp`, `core/database/criteria-to-mikro-orm*`, `core/graphql/format-graphql-error.ts`, `shared/transport/**`, with the specs whose subject disappears. Behavior of the running app that only a deleted spec proved (hidden 5xx, body-parser errors, 405 of MCP, boot without resolvers) stays covered by one app-level test each unless an e2e already covers it.
- **Kept**: `core/config`, `core/clock`, `core/database` (module, options, CLI config, migrations, health indicator with `@HealthIndicator()`, plus `MikroOrmPersistenceModule.forRoot()`), `core/graphql/root.resolver.ts`. No outbox, inbox, event store, dead letters, metrics, auth or messaging: nobody asked for them. No schema migration should result.
- **Repositories**: the write one extends `MikroOrmWriteRepository`, the read one `MikroOrmReadRepository`, both with the existing `NoteMapper`. Their mock-based unit specs go or shrink to what the app still owns; `test/notes-persistence.e2e-spec.ts` keeps proving the races. `test/criteria.e2e-spec.ts` stays, run through `MikroOrmReadRepository`.
- **REST**: `@Body({ schema })` and `@QueryCriteria`. The query handler still owns the maximum page size, so every transport answers `INVALID_PAGE_SIZE`. `HttpErrorsModule.forFeature` declares its 400.
- **GraphQL**: `GraphqlModule.forRoot({ autoSchemaFile: true, maxComplexity: 500 })`, and `@CriteriaArg` in the resolver instead of the note filter, sort and pagination inputs. The query changes from `notes(filters, sorts, pagination)` to `notes(criteria)`: update tests and README.
- **MCP**: `@McpTool()` classes that implement `IMcpTool`, and `McpModule.forRoot({ server: { name: "api", version: "1.0.0" }, allowAnonymous: true })`. Anonymous because authentication is still pending (#37); say so in a comment. Tools and their schemas keep their names and rules.
- **Docs**: `apps/api/README.md` (kits used, structure, how to add a context, remove a transport, remove the example, GraphQL example, JSON logs, `Origin` rejected by MCP). Do not touch `odd/tasks/api-ddd-base.md`.

Known conflict (do not work around it): rule `jsisques/cqrs-handler-wiring` demands `IQueryHandler<Q, PaginatedResult<...>>`, and the interface of ddd-kit takes one type argument. `FindNotesHandler` implements the one of ddd-kit; its single lint error is left for the parent (D1).

## Tasks

- [x] T1 (S1-S5): the whole replacement in `apps/api`. Route: worker (context backstop).
- [x] T2 (S5): accept the contract of ddd-kit in `@jsisques/eslint-config`, then pin that release here. Route: inline; waits for the release.
- [x] T3 (S1-S5): independent verification with PostgreSQL and the container image. Route: parent or verifier.

## Log

- L1 (user, verbatim): "Tenemos que usar en la app de nestjsel nestjs-kit nuestro"
- L2 (user, verbatim): "Se está publicando la v0.2.0"
- L3 (user choice, D1): "Arreglar antes eslint-config" — "Preparo un PR allí para que la regla acepte el contrato de ddd-kit. El PR de scaffold espera a que lo mergees y publiques."
- L4 (evidence): eslint-config PR #58 (issue #59) and release 1.1.0 merged by request of the user; 1.1.0 pinned here, which also covers #45.
- L5 (user choice): authorized deleting the replaced files of `apps/api/src`. The specs of the two note repositories stay, adapted.
- L6 (evidence): worker finished T1. Root check and test exit 0 on Node 26, lint with no rule disabled; 58 unit and 59 e2e tests on PostgreSQL; `db:migration:create` finds no changes. Differences of the kit: PUT and PATCH on `/mcp` answer 404 instead of 405; `application/problem+json` carries `charset=utf-8`; GraphQL answers `BAD_USER_INPUT` to an unknown operator and `INVALID_REQUEST` to a field that is not allowed.
- L7 (evidence): both container images build; `migrate` exits 0 and `api` answers readiness, REST, GraphQL and MCP, logs JSON and exits 0 on SIGTERM.
