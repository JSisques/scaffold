// Needs PostgreSQL with the migrations applied, and Redis.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { jobUuid } from "../src/core/queue/job-uuid";
import { QueueJobRunner } from "../src/core/queue/queue-job.runner";
import { openQueue } from "./queue";
import { startApp } from "./start-app";

const QUEUE = "heartbeat-record";

describe("Heartbeat (e2e)", () => {
  const { queue, remove } = openQueue(QUEUE);
  let app: INestApplication;

  const rowsOf = (id: string) =>
    app
      .get(MikroORM)
      .em.getConnection()
      .execute("select id from heartbeat where id = ?", [id]);

  beforeAll(async () => {
    await queue.obliterate({ force: true });
    app = await startApp();
    await app.get(QueueJobRunner).start();
  });

  afterAll(async () => {
    await app.close();
    await remove();
  });

  it("schedules one run at a time, every minute", async () => {
    await expect(queue.getJobSchedulers()).resolves.toMatchObject([
      { key: QUEUE, pattern: "* * * * *" },
    ]);
    await expect(queue.getGlobalConcurrency()).resolves.toBe(1);
    // At the minute, the set can be empty for an instant.
    await vi.waitFor(async () =>
      expect(await queue.getDelayed()).toMatchObject([
        {
          opts: { attempts: 3, backoff: { type: "exponential", delay: 1_000 } },
        },
      ]),
    );
  });

  it("stores one row for a run, also when it is delivered twice", async () => {
    const [job] = await queue.getDelayed();
    const id = jobUuid(QUEUE, job!.id!);
    // The same minute of an earlier run of the tests has the same id.
    await app
      .get(MikroORM)
      .em.getConnection()
      .execute("delete from heartbeat where id = ?", [id]);

    await job!.promote();
    await vi.waitFor(async () =>
      expect(await job!.getState()).toBe("completed"),
    );
    await expect(rowsOf(id)).resolves.toHaveLength(1);

    await job!.retry("completed");
    await vi.waitFor(async () =>
      expect(await queue.getJob(job!.id!)).toMatchObject({ attemptsMade: 2 }),
    );
    await vi.waitFor(async () =>
      expect(await job!.getState()).toBe("completed"),
    );
    await expect(rowsOf(id)).resolves.toHaveLength(1);
  });
});
