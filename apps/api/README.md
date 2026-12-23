# @repo/api

A [NestJS](https://nestjs.com/) API app for the `scaffold` monorepo: a DDD/CQRS
base on [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit), with
PostgreSQL and [MikroORM](https://mikro-orm.io/), linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).

> **Authentication is pending: every endpoint is open**.
> Do not expose the app to an untrusted network.

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait
export DATABASE_URL=postgres://scaffold:scaffold@localhost:5432/scaffold
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api build
pnpm --filter @repo/api start
```

## Environment variables

The app reads them from the process environment and fails at startup when one is
missing or invalid.

| Variable       | Required | Meaning                              |
| -------------- | -------- | ------------------------------------ |
| `DATABASE_URL` | yes      | `postgres://` or `postgresql://` URL |
| `PORT`         | no       | Listening port, `3000` by default    |

The compose file starts a local PostgreSQL with throwaway credentials.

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

`test:e2e` needs the migrations applied. It uses the compose database when
`DATABASE_URL` is unset, and leaves the rows it creates there.

## Migrations

The app never changes the schema at startup. Both commands build first and need
`DATABASE_URL`:

```sh
pnpm --filter @repo/api db:migrate           # apply pending migrations
pnpm --filter @repo/api db:migration:create  # diff the entities into a migration
```

Migrations and their schema snapshot live in `src/core/database/migrations/`;
commit both. Keep the generated file name: a `--name` suffix breaks the lint
naming rule. The build does not clean `dist/`, so delete it after removing or
renaming a migration or an entity.

## Structure

```text
src/
  main.ts, app.module.ts
  core/         technical code: config, buses, clock, context, errors,
                database, health, graphql
  shared/       the problem-details filter
  contexts/
    notes/      the example bounded context
      domain/          aggregate, value objects, event, view model, repository ports
      application/     create-note command, find-notes query
      infrastructure/  MikroORM entity, mapper, write and read repositories
      transport/       rest, graphql
test/           end-to-end specs
```

The layers and file names are enforced by lint: `domain` depends on nothing,
`application` on `domain`, and `infrastructure` and `transport` on both, never
on each other. Transports only use the bus ports.

## Add a context

1. Create `src/contexts/<name>/` with the folders above, following `notes`. Each
   artifact has its own folder, `<kind>/<name>/<name>.<suffix>.ts`; lint says
   which ones need a spec.
2. Declare its `<name>.module.ts`: register the entities with
   `MikroOrmModule.forFeature`, and the handlers, repositories, controllers,
   resolvers and tools as providers. Register the HTTP status of its exception
   codes in `ErrorStatusRegistry`.
3. Import the module in `app.module.ts`.
4. Run `pnpm --filter @repo/api db:migration:create` and apply it.
