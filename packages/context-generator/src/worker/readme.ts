import type { IWorkerNames } from "./generation.ts";

export const workerReadme = (
  { app, portVariable, heartbeatTable }: IWorkerNames,
  port: number,
  heartbeat: boolean,
) => `# @repo/${app}

A worker with the base of [\`@repo/worker\`](../worker/README.md), whose README
says how a job runs, and has the health checks, the traces, the migrations and the
steps to add a task. It runs apart from the other workers, with the same PostgreSQL
and Redis.

Say here what it is for, and why it is not a context of another worker.
${
  heartbeat
    ? "\nIt has the example `heartbeat`, which stores one row every minute.\n"
    : ""
}
## Quick start

From the repository root:

\`\`\`sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL
docker compose -f apps/worker/docker-compose.yml up -d --wait  # Redis
cp apps/${app}/.env.example apps/${app}/.env
pnpm --filter @repo/${app} db:migrate
pnpm --filter @repo/${app} start
\`\`\`

\`pnpm dev\` starts it in watch mode together with the other apps.

## What only this worker has

| What | Value |
| --- | --- |
| Prefix of its queues, and its name in the traces | \`${app}\` |
| Port of the health checks | \`${port}\`, or the one in \`${portVariable}\` |
| Table of its migrations | \`${app}_migrations\` |
${heartbeat ? `| Table of the example | \`${heartbeatTable}\` |\n` : ""}
The other environment variables and the commands are
[the ones of \`@repo/worker\`](../worker/README.md#environment-variables).

For a job that something else enqueues,
[its contract](../worker/README.md#add-a-job-that-something-else-enqueues) has the
prefix \`${app}\`.

## Container image

\`\`\`sh
docker build -f apps/${app}/Dockerfile -t scaffold-${app} .
\`\`\`
`;
