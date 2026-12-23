# @repo/api

A [NestJS](https://nestjs.com/) API app for the `scaffold` monorepo. It answers `GET /health/live` and `GET /health/ready`.

## Commands

From the repository root (pnpm workspace + Turbo):

```sh
pnpm --filter @repo/api dev          # start the app in watch mode
pnpm --filter @repo/api build        # compile to dist/
pnpm --filter @repo/api start        # run the built app (node dist/main.js)
pnpm --filter @repo/api lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/api check-types  # TypeScript type-check
pnpm --filter @repo/api test         # script and unit tests
pnpm --filter @repo/api test:e2e     # end-to-end tests
```

The same scripts can be run from within `apps/api` with `pnpm run <script>` after `pnpm install` at the root.

## Run

```sh
pnpm --filter @repo/api build
pnpm --filter @repo/api start
```

The server listens on the `PORT` environment variable, or `3000` by default:

```sh
curl http://localhost:3000/health/live
# {"status":"healthy"}
```
