// Needs PostgreSQL and Redis.
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { QueueJobRunner } from "../src/core/queue/queue-job.runner";
import { openQueue } from "./queue";
import { startApp } from "./start-app";

describe("Note reports (e2e)", () => {
  it("fails a job whose data does not match the contract, without retries", async () => {
    const { queue, remove } = openQueue(NOTE_REPORT_JOB.queue);
    const app = await startApp();
    await app.get(QueueJobRunner).start();
    const jobId = randomUUID();

    await queue.add(
      NOTE_REPORT_JOB.name,
      { requestedAt: "yesterday" },
      { jobId, attempts: 3 },
    );
    await vi.waitFor(async () =>
      expect(await queue.getJobState(jobId)).toBe("failed"),
    );

    await expect(queue.getJob(jobId)).resolves.toMatchObject({
      attemptsMade: 1,
      failedReason: expect.stringContaining("requestedAt"),
    });
    await app.close();
    await remove();
  });
});
