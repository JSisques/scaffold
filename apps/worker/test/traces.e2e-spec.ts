// Runs the built app: the SDK has to start before the rest of it, which only
// happens in the real process. Needs PostgreSQL and Redis.
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { freePort, runApp } from "./child-app";
import { openQueue } from "./queue";

const traceId = "0af7651916cd43dd8448eb211c80319c";
const parentSpanId = "b7ad6b7169203331";
const requestedAt = "2026-01-02T03:04:05.678Z";

async function startCollector() {
  const paths: string[] = [];
  const bodies: string[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      paths.push(req.url!);
      bodies.push(body);
      res.setHeader("content-type", "application/json").end("{}");
    });
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  onTestFinished(() => void server.close());
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, paths, bodies };
}

/** Runs one job, with the trace of who enqueued it, and stops the app. */
async function runJob(env: Record<string, string>) {
  const { queue, remove } = openQueue(NOTE_REPORT_JOB.queue);
  onTestFinished(remove);
  const jobId = randomUUID();
  await queue.add(
    NOTE_REPORT_JOB.name,
    { requestedAt },
    {
      jobId,
      telemetry: {
        metadata: JSON.stringify({
          traceparent: `00-${traceId}-${parentSpanId}-01`,
        }),
      },
    },
  );
  const app = runApp({ ...env, WORKER_PORT: `${await freePort()}` });
  await vi.waitFor(
    async () => expect(await queue.getJobState(jobId)).toBe("completed"),
    { timeout: 15_000, interval: 100 },
  );
  const stoppedAt = performance.now();
  app.child.kill("SIGTERM");
  const exit = await app.exit;
  const stopMs = performance.now() - stoppedAt;
  const logs = app
    .output()
    .split("\n")
    .filter((line) => line.includes(jobId))
    .map((line) => JSON.parse(line) as Record<string, unknown>);
  return { jobId, exit, logs, stopMs };
}

describe("Traces (e2e)", () => {
  it("sends the job, its command and its queries on SIGTERM, without values", async () => {
    const { url, paths, bodies } = await startCollector();

    const { jobId, exit, logs } = await runJob({
      OTEL_EXPORTER_OTLP_ENDPOINT: url,
      // Only the shutdown sends them.
      OTEL_BSP_SCHEDULE_DELAY: "600000",
    });

    expect(exit).toBe(0);
    expect(new Set(paths)).toEqual(new Set(["/v1/traces"]));
    interface ISpan {
      traceId: string;
      spanId: string;
      parentSpanId: string;
      name: string;
    }
    const spans: ISpan[] = bodies.flatMap((body) =>
      JSON.parse(body).resourceSpans.flatMap(
        (resource: { scopeSpans: { spans: ISpan[] }[] }) =>
          resource.scopeSpans.flatMap((scope) => scope.spans),
      ),
    );
    const trace = spans.filter((span) => span.traceId === traceId);
    const job = trace.find(({ name }) => name === "note-report")!;
    const command = trace.find(
      ({ name }) => name === "NoteReportCreateHandler",
    )!;
    const queries = trace
      .filter((span) => span.parentSpanId === command.spanId)
      .map(({ name }) => name);
    expect(job.parentSpanId).toBe(parentSpanId);
    expect(command.parentSpanId).toBe(job.spanId);
    expect(queries.join()).toMatch(/pg\.query:INSERT.*pg\.query:COMMIT/i);

    expect(bodies.join()).toContain("note_report");
    for (const value of [jobId, requestedAt]) {
      expect(bodies.join()).not.toContain(value);
    }

    expect(logs.length).toBeGreaterThan(1);
    for (const log of logs) {
      expect(log["trace_id"]).toBe(traceId);
    }
  }, 30_000);

  it("runs the jobs, and stops, when the destination is down", async () => {
    const { exit } = await runJob({
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${await freePort()}`,
      OTEL_BSP_SCHEDULE_DELAY: "1",
    });

    expect(exit).toBe(0);
  }, 30_000);

  it("stops in a few seconds when the destination never answers", async () => {
    const server = createServer(() => undefined);
    await once(server.listen(0, "127.0.0.1"), "listening");
    onTestFinished(() => {
      server.closeAllConnections();
      server.close();
    });
    const { port } = server.address() as AddressInfo;

    const { exit, stopMs } = await runJob({
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}`,
    });

    expect(exit).toBe(0);
    // Docker kills an app that takes 10 seconds.
    expect(stopMs).toBeLessThan(8_000);
  }, 30_000);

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

  it("does not trace without an endpoint", async () => {
    const { exit, logs } = await runJob({ OTEL_EXPORTER_OTLP_ENDPOINT: "" });

    expect(exit).toBe(0);
    expect(logs.length).toBeGreaterThan(1);
    expect(JSON.stringify(logs)).not.toContain("trace_id");
  }, 30_000);
});
