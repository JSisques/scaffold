import { Redis } from "ioredis";
import { beforeAll } from "vitest";
import { WORKER_NAME } from "../src/core/worker/worker-name.constants";

// The e2e suite runs against the docker-compose services unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://scaffold:scaffold@localhost:5432/scaffold";
// Always database 15 of Redis: the suite deletes queues, and the default one has
// the jobs of `pnpm dev`.
const redisUrl = new URL(process.env["REDIS_URL"] || "redis://localhost:6379");
redisUrl.pathname = "/15";
process.env["REDIS_URL"] = redisUrl.href;
// The dates of the schedules that an earlier run left would fail the readiness.
beforeAll(async () => {
  const redis = new Redis(redisUrl.href);
  await redis.del(`${WORKER_NAME}:schedules`);
  redis.disconnect();
});
delete process.env["WORKER_PORT"];
// The tests of the traces give it to the app that they start.
delete process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
