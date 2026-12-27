# Feature: worker app, and jobs that the api asks for

Issues: [#64](https://github.com/JSisques/scaffold/issues/64) and [#65](https://github.com/JSisques/scaffold/issues/65). Worktree: `../scaffold-worker`. Branches: `feat/worker` (from `origin/main` 2d0911c) and `feat/api-jobs` on top of it.
The text of each issue, with its acceptance criteria, is the complete specification.

## Specs

#64, acceptance criteria:

- S1: "The worker passes the DDD rules of `@jsisques/eslint-config` with no rule disabled"
- S2: "Schedules and jobs only use the bus ports"
- S3: "`pnpm dev` starts the api and the worker together, without port conflicts"
- S4: "The worker does not start when `DATABASE_URL` or `REDIS_URL` is missing or invalid, and the error does not show the URL"
- S5: "`/health/ready` answers 503 when PostgreSQL or Redis is down"
- S6: "The scheduled example stores its row, tested end to end with PostgreSQL and Redis"
- S7: "With two replicas, each scheduled run is enqueued once"
- S8: "A run that takes longer than its interval does not overlap with the next one, also with two replicas"
- S9: "The same job delivered twice leaves one row"
- S10: "A job that fails is retried, and stays in the failed jobs when it has no attempts left"
- S11: "On SIGTERM, a running job finishes before the process exits"
- S12: "The migrations of both apps apply to the same database in any order, and `db:migration:check` passes in both"
- S13: "The README explains how to add a scheduled task and a job, how to read data of the api, and how to remove the example or the whole app"
- S14: "`pnpm run check`, `pnpm run test` and the e2e tests pass"
- S23 (comment of #64): "the package name, the health port, the prefix of the queues, the migrations table and the snapshot should each be set in one place, and nothing should assume there is only one worker"

#65, acceptance criteria:

- S15: "Asking for a report answers 202 with the id of the job, and the worker stores the report, tested end to end with both apps, PostgreSQL and Redis"
- S16: "With the worker stopped, the request still answers 202, and the report is built when the worker is back"
- S17: "With Redis down, the request answers 503 without waiting, and the other endpoints keep working"
- S18: "Data that does not match the contract makes the job fail without retries"
- S19: "The same job delivered twice leaves one report"
- S20: "`application` and `domain` of the api do not import BullMQ"
- S21: "Following the README to remove the feature leaves an api with no dependency on Redis or BullMQ, and both apps pass their checks"
- S22: "`pnpm run check`, `pnpm run test`, the e2e tests and `db:migration:check` pass"

## Design

- Node 26, exact versions: `bullmq` 6.9.2 (6.9.3 is younger than the release-age gate) and `ioredis` 6.2.0, its peer.
- One queue for each kind of job. A scheduled queue has a global concurrency of 1, stored in Redis: a slow run does not overlap in any replica, and BullMQ only adds the next run when the current one starts, so runs do not pile up.
- The id of the job gives the id of the row, so a job delivered twice finds the row it wrote.
- MikroORM rewrites the snapshot from the whole database after `migration:up` (`snapshotOnMigrate`), and so it would take in the tables of the other app, and the next migration would drop them. Both apps turn it off.
- A table of the api is read with a virtual entity (`expression`), which has no migrations and cannot be written.
- The worker reads its port from `WORKER_PORT`: `PORT` would reach both apps in `pnpm dev`.

**Worker (T1)**. Copy the way `apps/api` works. The scripts, tsconfig, `package.json`, `src/core/clock`, `src/core/config` and `src/core/database` are copied already and only need the changes below.

- One place for what must be unique for each worker (S23): `src/core/worker/worker-name.constants.ts` has `WORKER_NAME = "worker"`, and the prefix of the queues, `migrations.tableName` (`worker_migrations`) and `migrations.snapshotName` (`.snapshot-worker`) come from it. `DEFAULT_PORT` (3001) stays in `src/core/config/port.ts`, whose error names `WORKER_PORT`.
- `loadConfig` gives `port`, `databaseUrl` and `redisUrl` (`redis:` or `rediss:`), with the same errors for both URLs, which never have the URL.
- `mikro-orm.options.ts` of both apps: `snapshotOnMigrate: false`, with a comment that says why.
- `src/core/queue/`:
  - One ioredis connection (`maxRetriesPerRequest: null`) from `REDIS_URL` for all the queues and workers, with an `error` listener that logs; closed on shutdown. `RedisHealthIndicator` (`redis`) answers unhealthy at once when the connection is not `ready`, and otherwise sends a `PING`.
  - `@QueueJob({ queue, schedule?: { pattern, tz? }, concurrency? })` marks a provider that implements `IQueueJob<TData>`: `run({ id, data })`. A job with a schedule lives in `transport/cron/jobs/<name>/<name>.job.ts`; one that another app enqueues lives in `transport/bullmq/consumers/<name>/<name>.consumer.ts`. It is the same mechanism for both.
  - `id` is a UUID: the id of the BullMQ job when it is one already, otherwise a deterministic one (v8) of the queue and the id of the job. The handler uses it as the id of the row and returns when the row exists, so a job delivered twice, or retried, writes one row.
  - `QueueJobRunner` finds the marked providers with the `DiscoveryService`, and refuses two with the same queue. `start()` creates one BullMQ `Worker` for each one (`concurrency` 1 by default; the last 100 finished and 1000 failed jobs are kept) and, for the scheduled ones, sets the global concurrency of the queue to 1 and calls `upsertJobScheduler` (3 attempts, exponential backoff from 1 s). It runs each job inside `runWithMessage` and logs name, id, outcome, attempt and duration through the logger port. `onModuleDestroy` closes the workers first, which waits for the running jobs, and then the queues and the connection.
  - `main.ts` calls `start()` after `listen()`: with Redis down at the start the process waits, `/health/ready` answers 503, and a pattern that is not valid ends the process. SIGTERM must also end it with Redis down.
- `src/contexts/heartbeat/`: `domain` with the aggregate (id, recordedAt), its builder and factory, the id value object, the primitives and the write repository; no event, view model or read side, because nothing uses them. `heartbeat-record` command, whose input is the id of the run; the date comes from the clock. `HeartbeatRecordJob` every minute only dispatches the command with `COMMAND_BUS`.
- `app.module.ts` without HTTP modules other than health.
- e2e: `test/setup-env.ts` uses the Redis database 15 by default, so that it does not take the jobs of `pnpm dev`. Jobs that only the tests need are providers of the tests, with random queue names. S6 promotes the delayed job of the scheduler instead of waiting a minute. S7 and S8 use a pattern of one second and two apps. S4 and S11 run `dist/main.js` as a child process: for S11 the test locks the `heartbeat` table, promotes the job, sends SIGTERM, sees that the process is alive, releases the lock, and sees the row and the exit code 0. `test:e2e` builds first.

**Note report (T3)**. Branch `feat/api-jobs`.

- `packages/contracts` (`@repo/contracts`, ESM, built to `dist/` with `files: ["dist"]`, `zod`): `src/note-report/note-report.contract.ts` exports `NOTE_REPORT_JOB` = `{ prefix: "worker", queue: "note-report", name: "note-report", schema }`, whose data is `{ requestedAt }` (ISO date), and its inferred type. The prefix says which worker takes the job; a spec of the worker compares it with `WORKER_NAME`. In Turborepo, `check-types`, `lint`, `test` and `dev` of both apps wait for `^build`.
- Api: its own context, `src/contexts/note-reports/`, so that it is removed as one folder and marked lines (`// Jobs`). `note-report-request` command: generates the id (UUID v7), takes `requestedAt` from the clock, and calls the port `note-report-queue`. The publisher `infrastructure/messaging/bullmq/note-report/` implements it. `POST /v1/notes/reports` answers 202 `{ jobId }`.
- `src/core/queue/` of the api: `REDIS_URL`, checked at startup, and one ioredis connection with `enableOfflineQueue: false` and a `commandTimeout`. The `Queue` of BullMQ breaks for good if Redis is down when it is created, so the publisher creates it when the connection is `ready`, and creates it again if that fails. When Redis is not ready, or does not answer, it throws an application exception that the module maps to 503. Nothing in `/health/ready`. The api starts with Redis down.
- The job has 3 attempts with exponential backoff, and its id is the UUID.
- Worker: `src/contexts/note-reports/`: `NoteReportConsumer` checks the data with the schema (an error is an `UnrecoverableError` of BullMQ, through a small function of `src/core/queue/`) and dispatches `note-report-create` with the id and `requestedAt`. The handler counts the notes created up to `requestedAt` with a read repository over a virtual entity of `note`, and stores a report (id, noteCount, requestedAt, createdAt) once.
- e2e with both apps (S15, S16, S19) in `apps/api/test/note-reports.e2e-spec.ts`, which runs `apps/worker/dist/main.js` as a child process. S17 uses a Redis that the test turns off, a TCP proxy, also for one that accepts and never answers. S18 in the e2e of the worker.
- S21: do what the README says in a scratch copy and run the checks there.

**Changes of the review (T4)**. Branch `feat/api-jobs`.

- `src/core/queue/job-publisher.ts` of the api: `JobPublisher`, an injectable service that `QueueModule` exports, with `publish({ prefix, queue, name }, { id, data })`. It has everything of the BullMQ publisher that is not of the note report: the check of the connection, the queue created when Redis is ready (one for each prefix and queue) and discarded after a failure, the logs, the default retries (3 attempts, exponential from 1 s, in one constant) and `QueueUnavailableException`. `NoteReportPublisher` only turns the port into the data of the contract and calls it.
- Worker, note reports, as `heartbeat` does already: `application/services/write/assert-note-report-not-exists/`, `domain/exceptions/note-report-already-exists/`, and `NoteReportConsumer` takes only that exception as done.

## Tasks

- [x] T1 (S1-S12, S14, S23): the worker app with the heartbeat example, its unit and e2e tests. Route: worker (context backstop).
- [x] T2 (S3, S11, S13): Compose, Dockerfile, CI and READMEs. Route: inline.
- [x] T3 (S15-S22): the contract, the api and the worker sides of the note report, tests, CI and READMEs. Route: worker (context backstop).
- [x] T4 (L9): the assert service of the note report and the generic publisher of the api. Route: worker (context backstop).

## Log

- L1 (user, 2026-12-27): "Tnemos que hacer la https://github.com/JSisques/scaffold/issues/64, la https://github.com/JSisques/scaffold/issues/65 / En su propio worktree"
- L2 (evidence, 2026-12-27): T1 and T2. Unit tests of the worker 46, e2e 19 (three runs), api 110 and 133. Migrations of both apps in both orders on fresh databases, with no snapshot changed. The images run with `infra/compose`: a row stored on the minute, exit code 0 on stop. In scratch copies, the example and the app were removed as the README says and the checks pass.
- L3 (decision, after the native review, approved with advisory findings): fixed the log of a job whose replica stops, the attempts without a test, `test:e2e` on the Redis of development and the migrations in the other order in CI. Not changed: `upsertJobScheduler` fails, and the process exits, when the next run was already completed and its scheduler no longer exists, which needs someone to delete it by hand; and `PING` has no limit of its own, because the health module stops waiting after 5 seconds (checked with a paused Redis).
- L4 (evidence): CodeQL rejects the SHA-1 that a UUID v5 needs, so the id of a job is a UUID v8 with SHA-256.
- L5 (evidence, 2026-12-27): T3. Unit tests: worker 68, api 147. e2e: api 142 (three runs), worker 20. With `infra/compose`, a POST gave 202 and its row; with Redis stopped, 503 in 15 ms, and with Redis paused, in 2 s. S21 done in a scratch copy: check, unit, e2e and migration checks pass, and the api has no Redis left.
- L6 (decision): lint (DDD-18) does not let a command import a read repository of the domain, so the worker counts the notes through the port `note-counter`, which its read repository implements.
- L7 (evidence, independent verification): SIGTERM could wait without end when Redis stopped answering. The worker now waits 5 seconds at most once its jobs have finished: a failing e2e test first, and 24 of 24 ends with a paused Redis.
- L8 (evidence, independent verification): S21 failed with the `dist/` of an earlier build, and the steps of `AGENTS.md` for the e2e of the api missed the contract, Redis and the worker. Both texts corrected and followed in a new clone.
- L9 (user review of the pull requests, 2026-12-27; decisions): the row that a job delivered again finds is an assert service that throws, and the job takes that exception as done (heartbeat and note reports); the check of Redis, the queue and the default retries of the api go to a generic service of `core/queue`; the queues get an issue in nestjs-kit and its tracking issue here.
- L10 (evidence): T4. Unit tests: api 169, worker 74. e2e: api 151, worker 21. Issues opened: JSisques/nestjs-kit#102 and #128.
- L11 (user review, 2026-12-27): "Si, dejalos en un paquete compartido": the scripts of both apps are in `packages/nest-scripts`. The health indicators, the job interfaces and the deterministic UUID go to the kits, with an issue in each one and its tracking issue here.
- L12: issues opened: JSisques/ddd-kit#478 and JSisques/ddd-kit#479, JSisques/nestjs-kit#103, and #129. #128 tracks the ones of the jobs.
