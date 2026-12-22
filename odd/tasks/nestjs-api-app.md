# Feature: NestJS api app in the scaffold monorepo

Add a new app named `api` under `apps/`, built on the NestJS framework, integrated with the pnpm workspace and turbo, passing the repo's root `pnpm run check`.
Refs: https://github.com/JSisques/scaffold/issues/25

## Specs

- S1 (user request, issue #25 body verbatim): "The scaffold monorepo does not include an API application yet: the `apps/` directory is currently empty." / "Add a new app named `api` in the monorepo, based on the NestJS framework."
- S2 (monorepo integration implied by "in the monorepo"): the app is picked up by the existing pnpm workspace (`apps/*` glob, no workspace file changes needed) and by turbo tasks (`build`, `lint`, `check-types`, `dev` already defined in `turbo.json`), and the root `pnpm run check` (`turbo run check-types lint build`) completes successfully with the app included.
- S3 (repo conventions): the app follows existing workspace conventions — package name in the `@repo/*` scope used by `packages/*`, `private: true`, TypeScript, ESLint via `@repo/eslint-config`, tsconfig via `@repo/typescript-config` base, Prettier-formatted. Existing shared packages and root configs must not change behavior for existing consumers.
- S4 (tests): the app includes at least a unit spec for the root module/controller (NestJS testing) and an e2e smoke test proving the app boots and answers a request; `pnpm --filter <api-package> test` (or equivalent) runs them.

## Tasks

- T1 (S1, S3): Scaffold `apps/api` as a NestJS TypeScript app (main bootstrap, AppModule, AppController with a basic health endpoint, DI wiring). Route: worker.
- T2 (S2, S3): Wire the app into the monorepo: package.json scripts (`build`, `dev`, `lint`, `check-types`, `test`, `start`), tsconfig extending `@repo/typescript-config/base`, ESLint config compatible with NestJS decorators (new export in `@repo/eslint-config` if needed, without altering existing ones), dependencies on workspace config packages. Route: worker.
- T3 (S4): Add unit and e2e tests (Nest default app spec + e2e smoke via supertest or @nestjs/testing) and verify they pass. Route: worker.
- T4 (S2): Root verification: `pnpm install`, `pnpm run check` green; app README documenting how to run it. Route: worker (docs) + parent (root check, commit). Commit: 736f465

- T5 (S3, S4): Fix the 7 non-blocking review findings (R2-001..003, R3-dev-runner-untested, R3-lint-unused-vars-off, R3-port-unvalidated, R3-stale-release-age-exclude) per L6. Route: worker. Commit: see git log (fix(api): address review findings)

## Log

- L1 (user request verbatim): "Tenemos que hacer esta issue https://github.com/JSisques/scaffold/issues/25 básicamente es hacer una nueva app que se llame api con el framework de nestjs"
- L2 (evidence): issue #25 fetched via gh — title "[enhancement]: Add a NestJS api app to the monorepo", body proposes adding app `api` based on NestJS; `apps/` confirmed empty; CI runs `pnpm install --frozen-lockfile` then `pnpm run check`.
- L3 (evidence, parent verification RED): scaffold written; `pnpm --filter @repo/api test` fails (ts-jest incompatible with TS 7.1.2), `build` fails (`nest build` needs TS 6 compiler API), `check-types` fails (@types/jest globals not resolved), `lint` passes; root `pnpm run check` fails. Fix delegated to same writer: @swc/jest transform, drop @nestjs/cli (tsc build/watch), tsconfig types for jest.
- L4 (evidence, second verification): lint/check-types/build/root `pnpm run check` GREEN (5/5). Remaining RED: (a) `pnpm install` exits 1 ERR_PNPM_IGNORED_BUILDS (@swc/core, @parcel/watcher) which would break CI frozen-lockfile install; (b) jest cannot load Nest 12 ESM-syntax @nestjs/testing under CJS. Writer fixing transformIgnorePatterns + minimal pnpm-workspace.yaml approved-builds key (parent-authorized).
- L5 (evidence, final verification GREEN): pnpm 12 uses `allowBuilds` (not `onlyBuiltDependencies`); `pnpm approve-builds @parcel/watcher @swc/core` fixed it — `pnpm install` exit 0. `pnpm --filter @repo/api test`: 2 suites / 2 tests passed (unit + e2e). Root `pnpm run check`: 5/5 tasks. Smoke: `start:start` + curl http://localhost:3000/ -> HTTP 200 "API is healthy". RDD assess: risk medium, reviewDue false (under budget), no verifier required. Committed 736f465 on feat/api-nestjs-app.
- L6 (user request verbatim): "Arregla todos los hallazgos" — refers to the 7 advisory findings of native review review-3b9071216e7d4c05: R2-001 pnpm-workspace.yaml settings unexplained (+dead @nestjs/cli entry, versions pinned in two places); R2-002 jest transform/transformIgnorePatterns duplicated in package.json and test/jest-e2e.json; R2-003 script name `start:start` reads as a typo; R3-dev-runner-untested apps/api/scripts/dev.mjs (stale dist can start before tsc recompiles, Windows shell:true kill, null exit code from signal exits 0); R3-lint-unused-vars-off packages/eslint-config/nest.js turns no-unused-vars off with no replacement; R3-port-unvalidated apps/api/src/main.ts PORT empty/non-numeric; R3-stale-release-age-exclude dead @nestjs/cli@12.1.0 entry.
- L7 (evidence): the worker model `llama.cpp/qwen4-35b-a3b` pinned in gentle-ai-worker was unavailable (two writers failed at launch, one stalled); user chose parent-edits for this fix round. All 7 findings fixed: RED observed for resolvePort spec (module missing) and unused import (TS6133); GREEN: jest 13+1 tests, node --test 5/5, root check 5/5, dev smoke 200 then clean tree kill, PORT=abc throws `Invalid PORT: "abc"`.
