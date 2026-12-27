import type { Span, SpanProcessor } from "@opentelemetry/sdk-trace";

/**
 * Removes the message of the failed spans, which stay marked as errors. The
 * instrumentation of `pg` writes there the error of PostgreSQL, which can quote
 * a value of the query.
 */
export class StatusMessageRemover implements SpanProcessor {
  onEnding(span: Span): void {
    span.setStatus({ code: span.status.code });
  }

  onStart(): void {}

  onEnd(): void {}

  async forceFlush(): Promise<void> {}

  async shutdown(): Promise<void> {}
}
