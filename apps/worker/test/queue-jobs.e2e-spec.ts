// Needs PostgreSQL and Redis. The jobs exist only for the tests.
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import {
  currentHandledMessage,
  type ILogger,
} from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { IQueueJob, IQueueJobRun } from "../src/core/queue/queue-job";
import {
  type IQueueJobOptions,
  QueueJob,
} from "../src/core/queue/queue-job.decorator";
import { QueueJobRunner } from "../src/core/queue/queue-job.runner";
import { openQueue } from "./queue";
import { startApp } from "./start-app";

const EVERY_SECOND = "* * * * * *";

function testJob(
  options: Omit<IQueueJobOptions, "queue">,
  run: (job: IQueueJobRun) => Promise<void>,
) {
  const queue = `test-${randomUUID()}`;
  @QueueJob({ ...options, queue })
  class TestJob implements IQueueJob {
    run = run;
  }
  return { queue, provider: TestJob };
}

/** Two replicas of the app with the same job. */
async function startReplicas(provider: new () => IQueueJob) {
  const apps = await Promise.all([startApp([provider]), startApp([provider])]);
  await Promise.all(apps.map((app) => app.get(QueueJobRunner).start()));
  return () => Promise.all(apps.map((app) => app.close()));
}

describe("Queue jobs (e2e)", () => {
  it("enqueues each scheduled run once with two replicas", async () => {
    const runs: string[] = [];
    const job = testJob(
      { schedule: { pattern: EVERY_SECOND } },
      async ({ id }) => {
        runs.push(id);
      },
    );
    const { queue, remove } = openQueue(job.queue);
    const close = await startReplicas(job.provider);

    await sleep(3_500);
    await close();

    const completed = await queue.getCompleted();
    const seconds = completed.map(({ id }) => id!.split(":").at(-1));
    expect(runs.length).toBeGreaterThanOrEqual(3);
    expect(new Set(runs).size).toBe(runs.length);
    expect(completed).toHaveLength(runs.length);
    expect(new Set(seconds).size).toBe(seconds.length);
    await expect(queue.getJobSchedulers()).resolves.toHaveLength(1);
    await expect(queue.getDelayed()).resolves.toHaveLength(1);
    await remove();
  }, 20_000);

  it("does not overlap a slow run with the next one, with two replicas", async () => {
    let running = 0;
    const seen: number[] = [];
    const job = testJob({ schedule: { pattern: EVERY_SECOND } }, async () => {
      seen.push(++running);
      await sleep(2_200);
      running -= 1;
    });
    const { queue, remove } = openQueue(job.queue);
    const close = await startReplicas(job.provider);

    await sleep(6_000);
    await close();

    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...seen)).toBe(1);
    // Runs do not pile up behind the slow one.
    const counts = await queue.getJobCounts("waiting", "delayed", "active");
    expect(counts["waiting"]! + counts["delayed"]!).toBeLessThanOrEqual(1);
    await remove();
  }, 30_000);

  it("retries a failed job and keeps it when no attempts are left", async () => {
    const runs: { id: string; correlationId?: string }[] = [];
    const job = testJob({}, async ({ id }) => {
      runs.push({
        id,
        correlationId: currentHandledMessage()?.context.correlationId,
      });
      throw new Error("boom");
    });
    const { queue, remove } = openQueue(job.queue);
    const app = await startApp([job.provider]);
    const log = vi.spyOn(app.get<ILogger>(LOGGER), "log");
    await app.get(QueueJobRunner).start();
    const jobId = randomUUID();

    await queue.add(job.queue, {}, { jobId, attempts: 2 });
    await vi.waitFor(async () =>
      expect(await queue.getJobState(jobId)).toBe("failed"),
    );

    expect(runs).toEqual([
      { id: jobId, correlationId: jobId },
      { id: jobId, correlationId: jobId },
    ]);
    await expect(queue.getFailed()).resolves.toMatchObject([
      { id: jobId, attemptsMade: 2, failedReason: "boom" },
    ]);
    for (const attempt of [1, 2]) {
      expect(log).toHaveBeenCalledWith("error", "Job failed", {
        job: job.queue,
        id: jobId,
        attempt,
        durationMs: expect.any(Number),
        error: "boom",
      });
    }
    await app.close();
    await remove();
  });

  it("gives the data to the job and logs that it completed", async () => {
    const runs: IQueueJobRun[] = [];
    const job = testJob({}, async (run) => {
      runs.push(run);
    });
    const { queue, remove } = openQueue(job.queue);
    const app = await startApp([job.provider]);
    const log = vi.spyOn(app.get<ILogger>(LOGGER), "log");
    await app.get(QueueJobRunner).start();
    const jobId = randomUUID();

    await queue.add(job.queue, { note: 1 }, { jobId });
    await vi.waitFor(async () =>
      expect(await queue.getJobState(jobId)).toBe("completed"),
    );

    expect(runs).toEqual([{ id: jobId, data: { note: 1 } }]);
    expect(log).toHaveBeenCalledWith("info", "Job completed", {
      job: job.queue,
      id: jobId,
      attempt: 1,
      durationMs: expect.any(Number),
    });
    await app.close();
    await remove();
  });

  it("refuses two jobs of the same queue", async () => {
    const first = testJob({}, async () => undefined);
    @QueueJob({ queue: first.queue })
    class SecondJob implements IQueueJob {
      async run() {}
    }
    const app = await startApp([first.provider, SecondJob]);

    await expect(app.get(QueueJobRunner).start()).rejects.toThrow(
      `Two jobs for the queue "${first.queue}"`,
    );
    await app.close();
  });

  it("rejects a pattern that is not valid", async () => {
    const job = testJob(
      { schedule: { pattern: "never" } },
      async () => undefined,
    );
    const { remove } = openQueue(job.queue);
    const app = await startApp([job.provider]);

    await expect(app.get(QueueJobRunner).start()).rejects.toThrow();
    await app.close();
    await remove();
  });
});
