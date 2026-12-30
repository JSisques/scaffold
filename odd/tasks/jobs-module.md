# Jobs module of nestjs-kit in the api and the worker

Issue [#128](https://github.com/JSisques/scaffold/issues/128). Branch `feat/jobs-module`.
Uses nestjs-kit 0.6.0, the release with JSisques/nestjs-kit#115.

## Specs

- **S1.** "Update `@jsisques/ddd-kit` and `@jsisques/nestjs-kit` to the versions with them." Also `MessagingModule.forRoot({ connection })`, now `backend: { type: "redis", ... }`.
- **S2.** "In `apps/worker`, replace `src/core/queue/` with the module. The jobs keep their files and only change their imports." `src/core/tracing/run-in-job-span.ts` and its spec go too: the module opens the span.
- **S3.** "In `apps/api`, replace `src/core/queue/` with the module. Keep `REDIS_URL` checked at startup, with no URL in the error."
- **S4.** "Give the `heartbeat` example a `maxSilenceMs`, so that `/health/ready` of the worker says when it stops running."
- **S5.** "Update the READMEs, also the steps to remove the jobs."
- **S6.** "Neither app has code of its own for the queues, only the configuration of the module."
- **S7.** "The e2e tests of the worker and the ones of the note reports pass with no change in what they check." Imports of internals, the names that the module gives (log field `queue`, indicator `jobs`, code `JOB_NOT_PUBLISHED`) may change. No check is removed or weakened.
- **S8.** "The default retries are written in one place."
- **S9.** "`/health/ready` of the worker answers 503 when the heartbeat stops being stored, and the README explains the option."
- **S10.** "The rows of a job delivered again after the update still have the same id, or the README says that they change." The kit uses UUID v5 where the app used v8, so the ids of scheduled runs change. The ones of the note reports, which are UUIDs already, do not.
- **S11.** "Removing the jobs as the README says still leaves an api with no Redis or BullMQ." (While the outbox to Redis is not used either: keep what the README says about messaging.)

## Tasks

- [x] T1. Migrate both apps, their tests and their READMEs to the module (S1-S11). Route: one worker.
- [x] T2. Pin the release of nestjs-kit with the traces, run every check and open the PR (S1, S7). Route: parent.

## Log

- **L1.** "En su propio worktree tenemos que hacer esta https://github.com/JSisques/scaffold/issues/128"
- **L2.** nestjs-kit 0.5.0 neither continues the trace of the api in the worker nor names the field of the data that does not match, and e2e tests check both. The user chose "Arreglarlo antes en nestjs-kit": JSisques/nestjs-kit#114 and JSisques/nestjs-kit#115.
- **L3.** T1 was written against the build of that PR. nestjs-kit 0.6.0 has it, and is what this branch pins.
- **L4.** `apps/web` stays in ddd-kit 0.8.0: no release of react-kit accepts 0.9 as its peer.
- **L5.** S11 was tried in a copy, with the steps of the README for the messages, the jobs and what both share: types, lint, build and unit tests pass in both apps, and the api has no `bullmq` or `ioredis`.
- **L6.** With nestjs-kit 0.6.0 pass `check`, `test`, the e2e tests of the api (255) and of the worker (28), and the ones in a browser (7).
- **L7.** An independent check found S1-S11 met. It asked to state the changes of the logs and to make two e2e checks stricter, which is done.
