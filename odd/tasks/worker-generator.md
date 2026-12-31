# Feature: worker generator

Issue: [#76](https://github.com/JSisques/scaffold/issues/76). Branch: `feat/worker-generator` (from `origin/main` ccd072c).
`pnpm gen:worker` creates another worker app from the base of `apps/worker`.

## Specs

- S1 (#76): "For the name `example` it creates `apps/example-worker` (`@repo/example-worker`)." It asks "The name." and "Whether to include the `heartbeat` example." "Before that, it says when a new worker is worth it."
- S2 (#76): "Gives it its own package name, health port, prefix for its queues, migrations table and snapshot."
- S3 (#76): "Adds its `Dockerfile`, its services in `infra/compose/compose.yml`, its CI steps and its files in the release-please configuration." "Updates the lockfile and prints the next steps." "It uses the PostgreSQL and the Redis that already exist."
- S4 (#76): "A generated worker passes `pnpm run check`, `pnpm run test` and its e2e tests with no change by hand"
- S5 (#76): "`pnpm dev` starts it together with the api and the other workers, without port conflicts"
- S6 (#76): "Two workers with the same example do not take jobs or schedules from each other"
- S7 (#76): "The migrations of all the apps apply to the same database in any order, and `db:migration:check` passes in each one"
- S8 (#76): "Its image builds, and `infra/compose` starts it with its migrations"
- S9 (#76): "An invalid name, or an app that already exists, is rejected before any file changes"
- S10 (#76): "The same answers can be passed as arguments, without prompts"
- S11 (#76): "CI generates a worker and runs its checks"
- S12 (#76): "It works when the first worker has no `heartbeat` example"
- S13 (#76): "The README explains when to add a context and when to add a worker"
- S14 (#76): "How CI and Compose list the apps. If adding one means editing many places, simplify that first."
- Out of scope (#76): removing or renaming a worker; jobs from one worker to another; other kinds of app.

## Design

- **A copy of `apps/worker`, not templates.** The base is technical setup that has to be the same in every worker, so it is read from the first one and cannot get old. Only the names change. `turbo gen workspace --copy` copies everything (the contexts, the migrations, `.env`) and renames only the package.
- **In `packages/context-generator`**, in `src/worker/`: it uses its writer, its questions and its errors.
- **The entity of the example is renamed** (`ExampleWorkerHeartbeatEntity`), so its table is `example_worker_heartbeat`: the apps share the database, and the first worker has `heartbeat`. The lint does not allow a `tableName` (DDD-41).
- **The variable of the port is `<NAME>_WORKER_PORT`:** `pnpm dev` gives the same environment to every app.
- **CI needs no edit for each worker:** its steps select `@repo/*worker`. Neither does release-please, which already selects `apps/*`.
- **Kubernetes is not generated:** the issue does not ask for it. The next steps and its README say it.

## Tasks

- [x] T1 (S4): the traces test of the worker runs the job of the heartbeat, so a generated worker has it; what needs `note-reports` goes in a file of its own. Route: inline.
- [x] T2 (S1, S2, S3, S9, S10, S12): the command and its specs. Route: inline.
- [x] T3 (S3, S11, S14): CI. Route: inline.
- [x] T4 (S13): READMEs and `AGENTS.md`. Route: inline.
- [x] T5 (S4-S8, S12): the criteria, in copies of the repository. Route: inline.

## Log

- L1 (user, verbatim): "En su propio worktree tenems que hacer esta https://github.com/JSisques/scaffold/issues/76"
- L2 (evidence, S7): with `example` and `empty` generated, the migrations apply in both orders and `db:migration:check` passes in each worker. The check of the api only passes in a database named `scaffold`, also before this change: its snapshot takes the name of the database.
- L3 (evidence, S4): `check`, `test` and the e2e pass with both workers generated: 16 e2e of `empty`, 26 of `example`, 28 of the first worker. One of `example` timed out once, at 5 seconds, with a load average of 50 in the machine, and passed when repeated.
- L4 (evidence, S5, S6): with `pnpm dev`, the api and three workers are healthy in 3000 to 3003. In three minutes each heartbeat table has three rows, with the same ids: with one table for both, a worker would skip the runs of the other.
- L5 (evidence, S8): `check-images.sh` builds and starts everything, with the two new workers.
- L6 (evidence, S12): the same checks pass in a copy whose first worker has no `heartbeat`, where `--heartbeat` is refused.
- L7 (independent verification, S3): the printed next steps did not say to create the `.env` of the new worker, and `db:migrate` fails without it. They do now, with a test.
