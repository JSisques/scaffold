// Runs the built app. Needs PostgreSQL and Redis.
import { randomUUID } from "node:crypto";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { freePort, runApp } from "./child-app";
import { startCollector } from "./collector";
import { openQueue } from "./queue";

describe("Traces of the note reports (e2e)", () => {
  it("sends no data of a job that fails, also in PostgreSQL", async () => {
    const { url, bodies } = await startCollector();
    const { queue, remove } = openQueue(NOTE_REPORT_JOB.queue);
    onTestFinished(remove);
    const add = async (data: object) => {
      const jobId = randomUUID();
      await queue.add(NOTE_REPORT_JOB.name, data, { jobId, attempts: 2 });
      return jobId;
    };
    const invalid = await add({ requestedAt: "s3cret" });
    // It matches the contract, but PostgreSQL has no year 0.
    const rejected = await add({ requestedAt: "0000-01-01T00:00:00.123Z" });

    const app = runApp({
      OTEL_EXPORTER_OTLP_ENDPOINT: url,
      WORKER_PORT: `${await freePort()}`,
    });
    await vi.waitFor(
      async () => {
        expect(await queue.getJobState(invalid)).toBe("failed");
        expect(await queue.getJobState(rejected)).toBe("failed");
      },
      { timeout: 15_000, interval: 100 },
    );
    app.child.kill("SIGTERM");
    await app.exit;

    await expect(queue.getJob(rejected)).resolves.toMatchObject({
      attemptsMade: 2,
      failedReason: expect.stringContaining("0000-01-01"),
    });
    expect(bodies.join()).toContain("note-report");
    // The span of the query that failed.
    expect(bodies.join()).toMatch(/"code":2/);
    for (const value of ["s3cret", "0000-01-01", invalid, rejected]) {
      expect(bodies.join()).not.toContain(value);
    }
  }, 30_000);
});
