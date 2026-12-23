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
