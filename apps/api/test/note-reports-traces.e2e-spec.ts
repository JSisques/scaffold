// Needs PostgreSQL with the migrations of both apps applied, Redis, and both
// apps built: the SDK only starts in the real processes.
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import {
  type ISpan,
  logsOf,
  spansOf,
  startCollector,
  startProcess,
} from "./traced-process";

const WORKER = {
  main: path.resolve("../worker/dist/main.js"),
  portVariable: "WORKER_PORT",
  ready: "Worker listening",
};

describe("Traces of the note reports (e2e)", () => {
  // Of its own: the worker would take the jobs of the other specs.
  const redisUrl = new URL(process.env["REDIS_URL"]!);
  redisUrl.pathname = "/13";
  const connection = new Redis(redisUrl.href, { maxRetriesPerRequest: null });
  const queue = new Queue(NOTE_REPORT_JOB.queue, {
    connection,
    prefix: NOTE_REPORT_JOB.prefix,
  });
  const closers: (() => unknown)[] = [];
  let bodies: string[];
  let jobId: string;
  let trace: ISpan[];
  let workerOutput: string;

  beforeAll(async () => {
    const { collector, port, ...received } = await startCollector();
    closers.push(() => collector.close());
    bodies = received.bodies;
    const env = {
      REDIS_URL: redisUrl.href,
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}`,
    };
    const api = await startProcess(env);
    closers.push(api.stop);
    const worker = await startProcess(env, WORKER);
    closers.push(worker.stop);
    const response = await vi.waitFor(
      () =>
        api.http
          .post("/v1/notes/reports")
          .set("baggage", "user=s3cret")
          .expect(202),
      { timeout: 10_000, interval: 200 },
    );
    jobId = response.body.jobId;
    await vi
      .waitFor(
        async () => expect(await queue.getJobState(jobId)).toBe("completed"),
        { timeout: 15_000, interval: 100 },
      )
      // CI failed here once, with a `waiting` job: say what the worker did.
      .catch(async (cause: unknown) => {
        const job = await queue.getJob(jobId);
        const details = {
          state: await queue.getJobState(jobId),
          attemptsMade: job?.attemptsMade,
          failedReason: job?.failedReason,
          stacktrace: job?.stacktrace,
          connectedWorkers: (await queue.getWorkers()).length,
          // A code other than 0: it crashed.
          workerExit: await worker.stop(),
        };
        throw new Error(
          `The job did not complete: ${JSON.stringify(details)}\n${worker.output()}`,
          { cause },
        );
      });
    await api.stop();
    await worker.stop();
    workerOutput = worker.output();
    const spans = spansOf(bodies);
    // Not the first one: a request that found no Redis has its own trace.
    const { traceId } = spans
      .filter(({ name }) => name === "NoteReportRequestHandler")
      .at(-1)!;
    trace = spans.filter((span) => span.traceId === traceId);
  }, 60_000);

  afterAll(async () => {
    for (const close of closers) await close();
    await queue.obliterate({ force: true });
    await queue.close();
    connection.disconnect();
  });

  const span = (name: string) => trace.find((one) => one.name === name);

  it("continues the trace of the request in the worker", () => {
    const request = span("NoteReportRequestHandler")!;
    const job = span("note-report");
    const command = span("NoteReportCreateHandler");

    expect(trace.filter(({ parentSpanId }) => !parentSpanId)).toMatchObject([
      { service: "api", name: "POST" },
    ]);
    expect(job).toMatchObject({
      service: "worker",
      parentSpanId: request.spanId,
    });
    expect(command).toMatchObject({
      service: "worker",
      parentSpanId: job!.spanId,
    });
  });

  it("writes the id of the trace in the logs of the worker", () => {
    const logs = logsOf(workerOutput).filter((log) =>
      JSON.stringify(log).includes(jobId),
    );

    expect(logs.length).toBeGreaterThan(1);
    for (const log of logs) {
      expect(log["trace_id"]).toBe(trace[0]!.traceId);
    }
  });

  it("does not pass the baggage of the request to the job", async () => {
    const job = await queue.getJob(jobId);

    expect(job!.opts.telemetry?.metadata).toContain(trace[0]!.traceId);
    expect(job!.opts.telemetry?.metadata).not.toContain("s3cret");
    expect(bodies.join()).not.toContain("s3cret");
  });
});
