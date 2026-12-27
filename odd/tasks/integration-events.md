# Feature: integration event example (outbox, BullMQ and a consumer)

Issue: [#56](https://github.com/JSisques/scaffold/issues/56). Worktree: `../scaffold-integration-events`. Branch: `feat/api-integration-events`, from `origin/main` ca6bb7a.
The text of the issue is the complete specification. Read it with `gh issue view 56 -R JSisques/scaffold`.

## Specs

- S1: "Creating a note leaves one line in the other context, tested end to end with PostgreSQL and Redis"
- S2: "If the command fails, there is neither a note nor a row in the outbox"
- S3: "With Redis down, creating a note still works, and the event arrives when Redis is back"
- S4: "The same event delivered twice leaves one line"
- S5: "A payload that does not match the contract ends in the dead letters"
- S6: "The other context imports only the contract of `notes`"
- S7: "The outbox is empty after the delivery"
- S8: "CI starts Redis for the e2e tests"
- S9: "The README explains the difference between a domain and an integration event, how to add one and how to remove messaging"
- S10: "`pnpm run check`, `pnpm run test`, the e2e tests and `db:migration:check` pass"
- S11: "`REDIS_URL` in the configuration of the app, checked at startup like `DATABASE_URL`, and declared in `apps/api/turbo.json` and in `eslint.config.mjs`."
- S12: "Redis in `apps/api/docker-compose.yml`, only on `127.0.0.1`, and in `infra/compose/compose.yml`, not published. With `maxmemory-policy noeviction`"
- S13: "Many projects will not need messaging. The README already explains how to remove each transport; add the same for this: the module, Redis, the entities, the migration and the example context."

## Design

Decided by the user: the relay and the consumer run in the api, one process; the second context is `activity`; one PR from `main`, independent of #117.

- Contract: `contexts/notes/application/integration-events/note-created/note-created.integration-event.ts`, as in the issue. `NoteCreateHandler` appends it after `save`, with `OUTBOX` of nestjs-kit.
- Queue: `api`, the queue of this application, in `relay.queues` and `consumer.queue`. The kit allows one queue for each application and one handler for each event name in it.
- `REDIS_URL` has its own file, `core/config/redis-url.ts` (`resolveRedisUrl`, required, `redis://` or `rediss://`, the error never has the value), read in `app.module.ts` as `METRICS_TOKEN` is. Not in `loadConfig`: the migrations use it and do not need Redis. It leaves messaging easy to remove.
- `MessagingModule.forRoot({ connection: { url }, relay, consumer })` in a `// Messaging` group of `app.module.ts`. `/health/ready` does not check Redis: the api works without it.
- Entities of the kit in one constant, `core/database/messaging-entities.constants.ts`, registered in the app and in the CLI config. One migration with the three tables and `activity`.
- `activity`: aggregate with `id`, `subjectId`, `occurredAt`. Its id is the `eventId` of the event, and the handler saves only when `findById` finds nothing: that is what makes the command safe to repeat, also when the inbox is bypassed. No read side and no transport but `transport/bullmq/consumers/note-created/`. `apps/worker/src/contexts/heartbeat` in `origin/feat/worker` has the same shape: follow it.
- E2E in `test/messaging.e2e-spec.ts`, with a PostgreSQL database and a Redis logical database of its own, because the apps of the other specs also run a relay and a consumer and would take its events. `test/redis-proxy.ts` of `origin/feat/worker:apps/worker` cuts Redis; here it must also come back on the same port.
- `bullmq` 6.9.2 and `ioredis` 6.2.0, the versions of #117, and `msgpackr-extract: false` in `allowBuilds`.

## Tasks

- [x] T1 (S1-S8, S10-S12): the event from the command to the consumer, with its tests, compose files and CI. Route: worker (context backstop).
- [x] T2 (S9, S13): the READMEs. Route: same worker.

## Log

- L1 (user, verbatim): "En un worktree propio tenemos que hacer esta https://github.com/JSisques/scaffold/issues/56"
- L2 (user, choices): one process, in the api; context `activity`; one PR from `main`.
- L3 (evidence): JSisques/eslint-config#75 is closed, and 3.3.0, already in use, accepts `application/integration-events/` and `transport/bullmq/consumers/`.
- L4 (evidence): `check`, `test` (167 unit tests of the api), `db:migration:check` and the 149 e2e tests pass with Node 26; the spec of messaging passes 3 times in a row. The image of the api builds. An earlier full run of the e2e had two timeouts in `notes-metrics` and `notes-traces`, with the machine under a load of 86.
- L5 (evidence, S13): a copy of the repository without messaging, made with the steps of the README, passes `check-types`, `lint` and `test`, and its new migration only drops the four tables.
- L6 (deviation): the lint accepts no spec next to a contract, so the spec of `NoteCreateHandler` checks it. `ActivityRecordCommand` also has the `eventId`, which the proposal of the issue does not: it is what identifies a repeated event.
- L7 (review): the native review approved d3f8679 and the independent verifier found the 13 specs met, also with two replicas, a real outage of Redis and `infra/compose` running. Their advice is applied: a `REDIS_URL` without a host is rejected, Redis writes each message to disk, the proxy of the tests only listens on this machine, the setup of the spec has 60 seconds, and the README says what to watch and in which order to deploy.
- L8 (slice): one PR of about 1,900 lines, as the user chose, because an outbox without its consumer must not reach `main`.
- L9 (user, verbatim): "Actualiza la PR, he mergeado bastantes cosas a main". #117, #125 and #126 are in `main`: merged, with one check of `REDIS_URL` for the jobs and the messages (`core/config/redis-url.ts`), the Redis of `apps/worker/docker-compose.yml` for both, database 14 of Redis for the spec of messaging, because every other spec now uses 15, and an empty schema for the test of `db:seed`, which only dropped `note`.
- L10 (user review of #127, `activity.module.ts`, verbatim): "This is not how we use to do this, we have constants, look at Gardenia api". The providers are in constants, as in `sisques-labs/gardenia-api`. As the user asked in #125, a repeated event is rejected by an assert service, and the consumer takes its exception as done.
- L11 (evidence, after the merge): `check`, the unit tests (api 189, worker 74, web 30), the migrations of both apps in both orders with `db:migration:check`, and the e2e of the api (159, twice) and of the worker (21) pass. The first run of the worker had 4 timeouts of 5 seconds, with the machine under a load of 70; the second one passed.
