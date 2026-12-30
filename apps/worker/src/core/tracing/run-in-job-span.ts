import {
  context,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
} from "@opentelemetry/api";

/**
 * Runs a job in a span with the name of its queue. It continues the trace of the
 * request that enqueued it, which is in the `metadata` of the job, or starts one.
 */
export async function runInJobSpan<T>(
  queue: string,
  metadata: string | undefined,
  run: () => Promise<T>,
): Promise<T> {
  return trace
    .getTracer("worker")
    .startActiveSpan(
      queue,
      { kind: SpanKind.CONSUMER },
      parentOf(metadata),
      async (span) => {
        try {
          return await run();
        } catch (error) {
          // Only its name: the message can have data of the job.
          span.setStatus({ code: SpanStatusCode.ERROR });
          span.setAttribute("error.type", (error as Error).name);
          throw error;
        } finally {
          span.end();
        }
      },
    );
}

// Anything can be in a queue, and the job must run anyway.
function parentOf(metadata: string | undefined) {
  try {
    const carrier: unknown = JSON.parse(metadata ?? "{}");
    // Only the trace: the api sends no baggage.
    return propagation.deleteBaggage(
      propagation.extract(context.active(), carrier),
    );
  } catch {
    return ROOT_CONTEXT;
  }
}
