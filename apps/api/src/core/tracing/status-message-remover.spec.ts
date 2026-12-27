import { SpanStatusCode } from "@opentelemetry/api";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { describe, expect, it } from "vitest";
import { StatusMessageRemover } from "./status-message-remover";

describe("StatusMessageRemover", () => {
  it("exports a failed span as an error without its message", () => {
    const exporter = new InMemorySpanExporter();
    const provider = new TracerProvider({
      spanProcessors: [
        new StatusMessageRemover(),
        new SimpleSpanProcessor({ exporter }),
      ],
    });

    const span = provider.getTracer("test").startSpan("pg.query");
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: 'invalid input syntax for type uuid: "s3cret"',
    });
    span.end();

    expect(exporter.getFinishedSpans().map(({ status }) => status)).toEqual([
      { code: SpanStatusCode.ERROR },
    ]);
  });
});
