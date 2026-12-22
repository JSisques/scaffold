# @repo/api

A [NestJS](https://nestjs.com/) API app for the `scaffold` monorepo. It exposes a health endpoint at `GET /`.

## Commands

From the repository root (pnpm workspace + Turbo):

```sh
pnpm --filter @repo/api dev          # start the app in watch mode
pnpm --filter @repo/api build        # compile to dist/
pnpm --filter @repo/api start:start  # run the built app (node dist/main.js)
pnpm --filter @repo/api lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/api check-types  # TypeScript type-check
pnpm --filter @repo/api test         # unit + e2e tests (Jest)
```

The same scripts can be run from within `apps/api` with `pnpm run <script>` after `pnpm install` at the root.

## Run

```sh
pnpm --filter @repo/api build
pnpm --filter @repo/api start:start
```

The server listens on the `PORT` environment variable, or `3000` by default:

```sh
curl http://localhost:3000
# API is healthy
```
