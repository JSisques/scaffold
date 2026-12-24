# Feature: Vitest and the `@/` alias in the api app

Move the tests of `apps/api` from Jest to Vitest, and replace its parent imports with the `@/` alias, enforced by `@jsisques/eslint-config`.
Branches, stacked on `feat/api-nestjs-kit` (#47): `test/api-vitest`, then `refactor/api-import-alias`.

## Specs

- S1 (user): "Pero hay que usar vitest"
- S2 (user): "tenemos rutas en los fichros que no son spec con ../../ en vez de con @ eso habría que revisarlo tambien con el lint para modos que no sean library". Scope chosen: "Cualquier ../" (only `./` stays relative), specs included.
- S3 (repo): no test is lost or weakened; `pnpm run check`, `pnpm run test`, `test:e2e`, the container images and `pnpm install --frozen-lockfile` keep working.

## Design

- **Vitest (T1)**: `vitest` exact pin (the kits use 5.1.x). Two configs or two projects: unit (`src/**/*.spec.ts`, no database) and e2e (`test/**/*.e2e-spec.ts`, with `test/setup-env.ts`). Same scripts: `test` keeps `node --test scripts/` first, `test:e2e` runs only the e2e. The e2e files share one database: keep whatever isolation they have today. Constructor injection by type needs decorator metadata: the kits get it from Vitest 5 and `emitDecoratorMetadata` with no plugin; add a plugin only if a test proves it is needed. `graphql` may load twice (ESM and CommonJS builds): the kit fixes it with `resolve.alias: [{ find: /^graphql$/, replacement: 'graphql/index.js' }]`.
- Import `describe`, `it`, `expect`, `vi`... from `vitest`, as the kits do; no globals. Remove `jest`, `@swc/jest`, `@swc/core`, `@types/jest`, the three `jest*.cjs`, the jest globals of `eslint.config.mjs`, `jest` in `types` of `tsconfig.json`, and the `allowBuilds` entries (with their comment) that nothing needs any more.
- The app itself does not change: neither its module format nor its source.
- **Alias (T3)**: `paths` `@/*` to `./src/*` in `apps/api/tsconfig.json`; `tsc-alias` after `tsc` in `build`, and a check that `dist` keeps no alias, as in `../shitaku`. `scripts/dev.mjs` must resolve it in watch mode too, and so must Vitest and the MikroORM CLI (it runs `dist`). `apps/api/test` is outside `src` and may keep `../src/...`.

## Tasks

- [x] T1 (S1, S3): Vitest in `apps/api`. Route: worker.
- [x] T2 (S2): rule in `@jsisques/eslint-config`, for the layout `application` only; with JSisques/eslint-config#61. Route: inline, in that repository.
- [x] T3 (S2, S3): alias in `apps/api` and the new lint version. Waits for the release of T2.

## Log

- L1 (user, verbatim): "Y me estoy fijando que tenemos rutas en los fichros que no son spec con ../../ en vez de con @ eso habría que revisarlo tambien con el lint para modos que no sean library"
- L2 (user answers): "Cualquier ../"; on specs: "Que implicaciones tiene quese aplique a los specs?", answered with a plan that includes them.
- L3 (user, verbatim): "Pero hay que usar vitest"
- L4 (evidence): T1: 58 unit and 59 e2e tests with Vitest, same names as with Jest and no assertion changed; a broken assertion exits 1; root check exit 0.
- L5 (evidence): T2: eslint-config #63 (`no-parent-imports`) and #64 (`QUERY_BUS`) open with CI green; not merged until T3 proves the rule here.
- L6 (evidence): T3: 76 imports use `@/`; with a local build of #63, lint passes, and a `../` import and a domain import of `@/core` fail. 58 unit and 59 e2e tests, `dev` with reload, migrations CLI and both images work. `dev` resolves the alias with a Node hook, because `tsc --watch` restarts the server before `tsc-alias` could run.
- L7 (evidence): #63 and #64 merged and released as eslint-config 2.0.0 by request of the user; pinned here, and both new rules report a deliberate violation.
