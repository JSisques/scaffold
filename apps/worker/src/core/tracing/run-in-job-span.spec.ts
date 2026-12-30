import { SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { NodeSDK } from "@opentelemetry/sdk-node";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from "@opentelemetry/sdk-trace";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runInJobSpan } from "./run-in-job-span";

const traceId = "0af7651916cd43dd8448eb211c80319c";
const parentId = "b7ad6b7169203331";

describe("runInJobSpan", () => {
  const exporter = new InMemorySpanExporter();

  const sdk = new NodeSDK({
    spanProcessors: [new SimpleSpanProcessor({ exporter })],
    metricReaders: [],
    logRecordProcessors: [],
    autoDetectResources: false,
  });

  beforeAll(() => {
    sdk.start();
  });

  beforeEach(() => {
    exporter.reset();
  });

  afterAll(async () => {
    await sdk.shutdown();
  });

  it("continues the trace that the job brings", async () => {
    const metadata = JSON.stringify({
      traceparent: `00-${traceId}-${parentId}-01`,
    });

    await expect(
      runInJobSpan("example", metadata, async () => "done"),
    ).resolves.toBe("done");

    const [span, ...others] = exporter.getFinishedSpans();
    expect(others).toEqual([]);
    expect(span).toMatchObject({
      name: "example",
      kind: SpanKind.CONSUMER,
      attributes: {},
      parentSpanContext: { traceId, spanId: parentId },
    });
    expect(span!.spanContext().traceId).toBe(traceId);
  });

  // Whoever writes in the queue chooses it, and the job must run anyway.
  it.each([undefined, "", "not json", "null", "7", '{"traceparent":7}'])(
    "runs the job in a trace of its own with the metadata %s",
    async (metadata) => {
      await expect(
        runInJobSpan("example", metadata, async () => "done"),
      ).resolves.toBe("done");

      const [span] = exporter.getFinishedSpans();
      expect(span!.parentSpanContext).toBeUndefined();
    },
  );

  it("marks a failed job as an error, without its message", async () => {
    const error = new TypeError("s3cret");

    await expect(
      runInJobSpan("example", undefined, () => Promise.reject(error)),
    ).rejects.toBe(error);

    const [span] = exporter.getFinishedSpans();
    expect(span).toMatchObject({
      status: { code: SpanStatusCode.ERROR },
      attributes: { "error.type": "TypeError" },
      events: [],
    });
    expect(span!.status.message).toBeUndefined();
  });
});
