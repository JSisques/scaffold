// Needs PostgreSQL with the migrations applied, and Redis.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { WORKER_NAME } from "../src/core/worker/worker-name.constants";
import { openQueue } from "./queue";
import { startApp } from "./start-app";

const QUEUE = "heartbeat-record";

describe("Heartbeat (e2e)", () => {
  const { queue, connection, remove } = openQueue(QUEUE);
  let app: INestApplication;

  const rowsOf = (id: string) =>
    app
      .get(MikroORM)
      .em.getConnection()
      .execute("select id from heartbeat where id = ?", [id]);

  const ready = async () => {
    const response = await fetch(`${await app.getUrl()}/health/ready`);
    return { status: response.status, body: await response.json() };
  };

  beforeAll(async () => {
    await queue.obliterate({ force: true });
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
    await remove();
  });

  it("schedules one run at a time, every minute", async () => {
    // At the minute, the set can be empty for an instant. The app schedules it
    // in the background.
    await vi.waitFor(async () =>
      expect(await queue.getDelayed()).toMatchObject([
        {
          opts: { attempts: 3, backoff: { type: "exponential", delay: 1_000 } },
        },
      ]),
    );
    await expect(queue.getJobSchedulers()).resolves.toMatchObject([
      { key: QUEUE, pattern: "* * * * *" },
    ]);
    await expect(queue.getGlobalConcurrency()).resolves.toBe(1);
  });

  it("stores one row for a run, also when it is delivered twice", async () => {
    const log = vi.spyOn(app.get<ILogger>(LOGGER), "log");
    const [job] = await queue.getDelayed();
    // The same minute of an earlier run of the tests has the same id.
    await app
      .get(MikroORM)
      .em.getConnection()
      .execute(
        "delete from heartbeat where recorded_at > now() - interval '2 minutes'",
      );

    await job!.promote();
    await vi.waitFor(async () =>
      expect(await job!.getState()).toBe("completed"),
    );
    // The app also runs the jobs of the other queues.
    const completed = () =>
      log.mock.calls
        .filter(
          ([, message, fields]) =>
            message === "Job completed" && fields?.["queue"] === QUEUE,
        )
        .map(([, , fields]) => fields!["id"] as string);
    const id = completed()[0]!;
    await expect(rowsOf(id)).resolves.toHaveLength(1);

    await job!.retry("completed");
    await vi.waitFor(async () =>
      expect(await queue.getJob(job!.id!)).toMatchObject({ attemptsMade: 2 }),
    );
    await vi.waitFor(async () =>
      expect(await job!.getState()).toBe("completed"),
    );
    await expect(rowsOf(id)).resolves.toHaveLength(1);
    // Both deliveries got the same id.
    await vi.waitFor(() =>
      expect(completed().filter((one) => one === id)).toHaveLength(2),
    );
    log.mockRestore();
  });

  it("is not ready when the heartbeat stops being stored, until a good run", async () => {
    const old = Date.now() - 6 * 60 * 1_000;
    // Again if a run of the minute ends in between.
    await vi.waitFor(async () => {
      await connection.hset(`${WORKER_NAME}:schedules`, {
        [`${QUEUE}:since`]: old,
        [`${QUEUE}:finished`]: old,
      });
      expect(await ready()).toMatchObject({
        status: 503,
        body: { indicators: { schedules: { status: "unhealthy" } } },
      });
    });

    await vi.waitFor(async () =>
      expect(await queue.getDelayed()).toHaveLength(1),
    );
    const [job] = await queue.getDelayed();
    await job!.promote();

    await vi.waitFor(async () =>
      expect(await ready()).toMatchObject({
        status: 200,
        body: { indicators: { schedules: { status: "healthy" } } },
      }),
    );
  });
});
