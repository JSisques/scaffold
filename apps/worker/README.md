# @repo/worker

A [NestJS](https://nestjs.com/) app that runs tasks outside a request: on a
schedule, or when something puts a job in its queues. It has the DDD/CQRS base
of [`@repo/api`](../api/README.md), with [BullMQ](https://docs.bullmq.io/) on
Redis for the queues and PostgreSQL for the data.

```text
Schedule -> BullMQ queue -> job -> command -> PostgreSQL
```

It has two examples: `heartbeat` stores one row every minute, and `note-reports`
stores a report that [the api asks for](../api/README.md#jobs).

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL
docker compose -f apps/worker/docker-compose.yml up -d --wait  # Redis
cp apps/worker/.env.example apps/worker/.env
pnpm --filter @repo/contracts build  # Turborepo does it; `pnpm --filter` does not
pnpm --filter @repo/worker db:migrate
pnpm --filter @repo/worker start
```

`pnpm dev` starts it in watch mode together with the other apps.

## Environment variables

The app fails at startup when one is missing or invalid. The error never shows a
URL.

| Variable                      | Required | Meaning                                               |
| ----------------------------- | -------- | ----------------------------------------------------- |
| `DATABASE_URL`                | yes      | `postgres://` or `postgresql://` URL                  |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no       | Turns on the [traces](#traces) and says where they go |
| `REDIS_URL`                   | yes      | `redis://` or `rediss://` URL                         |
| `WORKER_PORT`                 | no       | Port of the health checks, `3001` by default          |

`dev`, `start` and `db:*` also read them from `apps/worker/.env`, if it exists. A
variable that is already in the environment wins. Git ignores that file, and the
image does not have it.

It does not read `PORT`, because with `pnpm dev` the api would get the same one.

Redis must have `maxmemory-policy noeviction`, as in the compose files: with
another policy it deletes jobs when it has no memory left.

## Commands

```sh
pnpm --filter @repo/worker dev          # start the app in watch mode
pnpm --filter @repo/worker build        # compile to dist/
pnpm --filter @repo/worker start        # run the built app
pnpm --filter @repo/worker lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/worker check-types  # TypeScript type-check
pnpm --filter @repo/worker test         # unit tests, no services
pnpm --filter @repo/worker test:e2e     # the real app against PostgreSQL and Redis
```

`db:*`, `test:e2e` and the other commands with `pnpm --filter` need
`pnpm --filter @repo/contracts build` first.

`test:e2e` needs the migrations applied. Without variables it uses the compose
services. It always uses the Redis database 15, so that it does not take the jobs of
`pnpm dev`.

## How a job runs

- **One queue for each kind of job.** Each replica runs one job of a queue at a
  time, or what `concurrency` says.
- **A scheduled run is enqueued once**, with any number of replicas. A run that
  takes longer than its interval does not overlap with the next one: the next one
  waits, and the ones that were due in the meantime are skipped.
- **A job may run more than once:** when it fails, or when its replica stops in
  the middle. Every run gets the same `id`, a UUID, so use it as the id of the row
  you write. An assert service of the command rejects an id that exists, and the job
  takes that exception as done, as `heartbeat` does.
- **A job that fails is retried** up to 3 times in total, waiting 1 second and
  then 2. After that it stays in the failed jobs of its queue. Redis keeps the last
  100 finished jobs and 1000 failed ones of each queue.
- **On SIGTERM** the app takes no more jobs and waits for the running ones.
  `infra/compose` gives it one minute; if your jobs are longer, raise
  `stop_grace_period`. A job that is cut runs again in another replica, and the
  log has "Job stalled". If it is cut a second time, it goes to the failed jobs.

A task that keeps the CPU busy for more than 30 seconds without an `await` does not
renew its lock, and another replica starts it again: split it.

Each run writes a log with the name and id of the job, the attempt, the outcome
and the duration. Its `id` is the `correlationId` of everything that it logs.

`GET /health/live` answers 200 while the process runs, and `GET /health/ready`
503 when PostgreSQL or Redis does not answer. The port is only for that: do not
publish it.

## Traces

They work like [the ones of the api](../api/README.md#traces): off without
`OTEL_EXPORTER_OTLP_ENDPOINT`, with the same variables, and with no data of the
jobs or values of the queries. Each run of a job has a span with the name of its
queue. The run continues the trace of the request that enqueued it, also when it is
retried, and a scheduled one starts its own:

```text
POST                              api
  NoteReportRequestHandler        api
    note-report                   worker
      NoteReportCreateHandler     worker
        pg.query:INSERT           worker
```

The api sends that trace in the `telemetry.metadata` option of the job, which is
where BullMQ keeps it: an object with `traceparent`, as JSON. Anyone else who
enqueues a job can do the same.

[Jaeger](../api/README.md#see-them-in-local) shows them in local, in the service
`worker`. The health checks and the requests that a job makes over HTTP are not
traced: for the second ones, add their instrumentation in
`src/core/tracing/start-tracing.ts`.

## Add a scheduled task

1. Write the command in `src/contexts/<name>/`, as in the api: see
   [Add a context](../api/README.md#add-a-context).
2. Write `transport/cron/jobs/<task>/<task>.job.ts`, following
   `heartbeat-record.job.ts`:

   ```ts
   @QueueJob({ queue: "report-build", schedule: { pattern: "0 * * * *" } })
   @Injectable()
   export class ReportBuildJob implements IQueueJob {
     constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

     async run({ id }: IQueueJobRun): Promise<void> {
       await this.commands.dispatch(new ReportBuildCommand({ id }));
     }
   }
   ```

   The pattern is a cron one, with an optional first field for the seconds, in
   the time zone of the process or in `tz`. The job holds no logic: it only
   dispatches a command.

3. Add it to the providers of the module of the context, and the module to
   `app.module.ts`.

Redis stores the schedules. When you delete or rename a task, delete the one of its
old queue too, or it leaves a job that nobody takes:

```sh
docker compose -f apps/worker/docker-compose.yml exec redis \
  sh -c 'redis-cli --scan --pattern "worker:report-build:*" | xargs redis-cli del'
```

PostgreSQL cancels a statement that runs for over 30 seconds. If a task needs more,
change the limits in `src/core/database/database.module.ts`.

## Add a job that something else enqueues

It is the same class, without `schedule`, in
`transport/bullmq/consumers/<task>/<task>.consumer.ts`. The example is
`note-report.consumer.ts`, whose job [the api asks for](../api/README.md#jobs).

1. Declare the prefix, the queue, the name and the schema of the data in
   [`@repo/contracts`](../../packages/contracts/), as `note-report.contract.ts`
   does, with its line in the `exports` of the package. The prefix is the name of
   the worker.
2. The data comes from outside the app: check it with `parseJobData` before you
   dispatch the command. Data that does not match fails the job without retries.

Whoever enqueues it uses a BullMQ `Queue` with that name and prefix, and chooses
`attempts` and `backoff` there. If the id of the job is a UUID, the run gets that
same `id`.

## Read data of the api

Both apps use the same database, and each one owns its tables: the worker never
writes the ones of the api. To read one, declare a virtual entity in the
`infrastructure` of your context, with only the columns that you need, and use it in
a read repository of your own:

```ts
export const NoteEntity = defineEntity({
  name: "NoteEntity",
  expression: "select id, title from note",
  properties: { id: p.uuid(), title: p.string() },
});
```

It has no table for MikroORM: it cannot be written, and it stays out of the
migrations. Register it with `MikroOrmModule.forFeature`, like any other. If the api
changes one of those columns, change it here too.

`note-reports` counts the notes this way. Its command cannot import a `-read`
repository port of `domain/`, a rule of lint, so the port is in
`application/ports/`.

## Migrations

The commands are the ones of the api, `db:migrate`, `db:migration:create` and
`db:migration:check`, and so are [its rules](../api/README.md#migrations). The
applied ones are in the table `worker_migrations`, so the migrations of both apps
can run in any order.

## Structure

```text
src/
  main.ts, app.module.ts
  core/         config, clock, database, tracing, the queues and the name of
                the worker
  contexts/
    heartbeat/  the example of a scheduled task
      domain/          aggregate and its builder, value object, repository port
      application/     heartbeat-record command, assert service
      infrastructure/  MikroORM entity, mapper and write repository
      transport/       cron: the scheduled job
    note-reports/  the example of a job of the api
      application/     note-report-create command, assert service, port that counts the notes
      transport/       bullmq: the consumer
test/           end-to-end specs
```

The rules of the layers are the ones of [the api](../api/README.md#structure).

What must be different in another worker is in `src/core/worker/` (its name, which
gives the prefix of the queues, the service of the traces, the table of the migrations and the snapshot), in
`src/core/config/port.ts` (the port and its variable) and in `package.json` (the
name of the package).

## Container images

`Dockerfile` has the targets `worker` and `migrate`, like
[the ones of the api](../api/README.md#container-images). The build context is the
repository root:

```sh
docker build -f apps/worker/Dockerfile --target worker -t scaffold-worker .
```

## Remove the example

1. Delete `src/contexts/heartbeat/` and the `test/heartbeat*.e2e-spec.ts` files.
2. Remove the `HeartbeatModule` lines from `app.module.ts`.
3. Delete the migrations in `src/core/database/migrations/` and `dist/`, and leave
   `"tables": []` in the snapshot. Do not delete the snapshot: without it, MikroORM
   compares with the database, and the next migration would drop the tables of the
   api. If other contexts remain, such as `note-reports`, create their migration
   again with `db:migration:create`.
4. If they were already applied, drop the tables `heartbeat` and
   `worker_migrations`.

`note-reports` is the worker side of the jobs of the api: to remove it, follow
[Remove the jobs](../api/README.md#remove-the-jobs). Its report counts the notes,
so if you remove the `notes` of the api, the report goes with them.

## Remove the app

First [remove the jobs](../api/README.md#remove-the-jobs) from the api. Its
integration events use the same Redis: remove
[them](../api/README.md#remove-messaging) too, or keep what these steps delete of
Redis and move `docker-compose.yml` to the api.

1. Delete `apps/worker/`.
2. Delete the services `redis`, `worker` and `worker-migrate` and the volume
   `redis-data` from `infra/compose/compose.yml`.
3. Delete its lines, and the ones of Redis, from `.github/workflows/ci.yml` and the
   READMEs of the root, `infra/` and `infra/compose/`, and from `AGENTS.md`.
4. Run `pnpm install`, and drop its tables if you applied its migrations.
