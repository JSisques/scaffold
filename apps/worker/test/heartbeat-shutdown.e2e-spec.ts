// Runs the built app. Needs PostgreSQL with the migrations applied, and Redis.
import { setTimeout as sleep } from "node:timers/promises";
import { MikroORM } from "@mikro-orm/postgresql";
import { describe, expect, it, vi } from "vitest";
import { mikroOrmOptions } from "../src/core/database/mikro-orm.options";
import { jobUuid } from "../src/core/queue/job-uuid";
import { freePort, readiness, runApp } from "./child-app";
import { openQueue } from "./queue";
import { redisProxy } from "./redis-proxy";

const QUEUE = "heartbeat-record";

describe("SIGTERM with a running job (e2e)", () => {
  // Without Redis the worker cannot report the job, which stays for later.
  it.each([
    "with Redis",
    "after losing Redis",
    "with a Redis that stops answering",
  ])(
    "lets a running job finish before the process exits, %s",
    async (redis) => {
      const { queue, remove } = openQueue(QUEUE);
      await queue.obliterate({ force: true });
      const orm = await MikroORM.init({
        ...mikroOrmOptions(process.env["DATABASE_URL"]!),
        entities: [],
      });
      const proxy = await redisProxy();
      const port = await freePort();
      const app = runApp({ WORKER_PORT: `${port}`, REDIS_URL: proxy.url });
      await readiness(app.child, port);
      const job = await vi.waitFor(
        async () => {
          const [delayed] = await queue.getDelayed();
          expect(delayed).toBeDefined();
          return delayed!;
        },
        { timeout: 10_000 },
      );
      const id = jobUuid(QUEUE, job.id!);
      const connection = orm.em.getConnection();
      await connection.execute("delete from heartbeat where id = ?", [id]);

      // The job waits for the table until the lock is released.
      await connection.transactional(async (transaction) => {
        await connection.execute(
          "lock table heartbeat in access exclusive mode",
          [],
          "run",
          transaction,
        );
        await job.promote();
        // Redis marks the job as active before the app has it.
        await vi.waitFor(async () =>
          expect(
            await connection.execute(
              "select 1 from pg_locks where not granted and relation = 'heartbeat'::regclass",
            ),
          ).toHaveLength(1),
        );
        if (redis === "after losing Redis") proxy.cut();
        if (redis === "with a Redis that stops answering") proxy.silence();
        app.child.kill("SIGTERM");
        await sleep(1_000);
        expect(app.child.exitCode).toBeNull();
        expect(app.child.signalCode).toBeNull();
      });

      await expect(app.exit).resolves.toBe(0);
      await expect(
        connection.execute("select id from heartbeat where id = ?", [id]),
      ).resolves.toHaveLength(1);
      proxy.cut();
      await orm.close();
      await remove();
    },
    30_000,
  );
});
